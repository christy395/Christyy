package com.nexusrp.mobile

import android.content.Context
import android.net.Uri
import android.os.Build
import android.util.Log
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.Locale

internal data class NexusGameAsset(val path: String, val cacheUrl: String, val size: Long, val sha256: String)
internal data class NexusGameManifest(val version: String, val assets: List<NexusGameAsset>, val rawJson: String)
internal data class NexusGameUpdate(val manifest: NexusGameManifest, val changedAssets: List<NexusGameAsset>, val removedAssets: List<String>, val totalBytes: Long)

/** Downloads only changed game files and verifies each file before activating it. */
internal class GameAssetUpdater(context: Context) {
    private val appContext = context.applicationContext
    private val updateRoot = File(appContext.filesDir, "nexus-game-update")
    private val activeDir = File(updateRoot, "active")
    private val stagingDir = File(updateRoot, "staging")
    private val backupDir = File(updateRoot, "backup")
    private val installedManifestFile = File(updateRoot, "installed-manifest.json")
    private val baseUrl = "https://nexus-rp.pages.dev"

    init {
        resetOverlayWhenApkChanges()
        recoverInterruptedUpdate()
    }

    fun updatedFile(relativePath: String): File? {
        if (!isSafePath(relativePath)) return null
        return File(activeDir, relativePath).takeIf { it.isFile }
    }

    fun checkForUpdate(): NexusGameUpdate? {
        val local = readInstalledManifest()
        val remote = readRemoteManifest()
        val hashes = local.assets.associate { it.path to it.sha256 }
        val changed = remote.assets.filter { hashes[it.path] != it.sha256 }
        val remotePaths = remote.assets.mapTo(HashSet()) { it.path }
        val removed = local.assets.map { it.path }.filterNot { it in remotePaths }
        // A version-label-only manifest change is not a game update.
        if (changed.isEmpty() && removed.isEmpty()) return null
        val total = changed.sumOf { it.size }
        if (total > MAX_UPDATE_BYTES) throw IllegalStateException("The game update is too large.")
        return NexusGameUpdate(remote, changed, removed, total)
    }

    fun applyUpdate(update: NexusGameUpdate, isCancelled: () -> Boolean, onProgress: (Long, Long, String) -> Unit) {
        updateRoot.mkdirs()
        stagingDir.deleteRecursively()
        backupDir.deleteRecursively()
        if (activeDir.exists()) activeDir.copyRecursively(stagingDir, overwrite = true) else stagingDir.mkdirs()
        // Remove obsolete files from the staged copy, never from active files.
        for (path in update.removedAssets) File(stagingDir, path).delete()

        var downloaded = 0L
        try {
            for (asset in update.changedAssets) {
                if (isCancelled()) throw InterruptedException("Update cancelled")
                val destination = File(stagingDir, asset.path)
                destination.parentFile?.mkdirs()
                downloadAndVerify(asset, destination, isCancelled) { current ->
                    onProgress(downloaded + current, update.totalBytes, asset.path)
                }
                downloaded += asset.size
                onProgress(downloaded, update.totalBytes, asset.path)
            }
            if (isCancelled()) throw InterruptedException("Update cancelled")

            val pendingManifest = File(updateRoot, "manifest.pending")
            pendingManifest.writeText(update.manifest.rawJson, Charsets.UTF_8)
            var hadActive = false
            if (activeDir.exists()) {
                if (!activeDir.renameTo(backupDir)) throw IllegalStateException("Could not prepare the current game files.")
                hadActive = true
            }
            if (!stagingDir.renameTo(activeDir)) {
                if (hadActive) backupDir.renameTo(activeDir)
                throw IllegalStateException("Could not activate the downloaded game files.")
            }
            try {
                replaceFile(pendingManifest, installedManifestFile)
            } catch (error: Exception) {
                activeDir.deleteRecursively()
                if (hadActive) backupDir.renameTo(activeDir)
                throw error
            }
            backupDir.deleteRecursively()
        } catch (error: Exception) {
            stagingDir.deleteRecursively()
            File(updateRoot, "manifest.pending").delete()
            if (backupDir.exists() && !activeDir.exists()) backupDir.renameTo(activeDir)
            throw error
        }
    }

    /**
     * Restore a usable overlay if Android killed the process during activation.
     * If the new overlay was already switched in, keep it and discard the old backup;
     * an out-of-date manifest will cause the next check to safely retry the changed files.
     */
    private fun recoverInterruptedUpdate() {
        if (!updateRoot.exists()) return
        if (!activeDir.exists() && backupDir.exists()) {
            if (!backupDir.renameTo(activeDir)) {
                throw IllegalStateException("Could not restore the previous game files.")
            }
        } else if (backupDir.exists()) {
            backupDir.deleteRecursively()
        }
        stagingDir.deleteRecursively()
        File(updateRoot, "manifest.pending").delete()
    }

    private fun readInstalledManifest(): NexusGameManifest {
        if (installedManifestFile.isFile) {
            try { return parseManifest(installedManifestFile.readText(Charsets.UTF_8)) }
            catch (error: Exception) { Log.w(TAG, "Stored update manifest is invalid; using APK manifest.", error) }
        }
        val bundled = appContext.assets.open("game/game-assets.json").bufferedReader().use { it.readText() }
        return parseManifest(bundled)
    }

    private fun readRemoteManifest(): NexusGameManifest {
        val connection = URL("$baseUrl/game-assets.json?check=" + System.currentTimeMillis()).openConnection() as HttpURLConnection
        connection.requestMethod = "GET"
        connection.instanceFollowRedirects = true
        connection.useCaches = false
        connection.connectTimeout = 20000
        connection.readTimeout = 30000
        connection.setRequestProperty("Accept", "application/json")
        connection.setRequestProperty("Cache-Control", "no-cache, no-store")
        connection.setRequestProperty("Pragma", "no-cache")
        try {
            if (connection.responseCode != HttpURLConnection.HTTP_OK) {
                throw IllegalStateException("Update service returned HTTP " + connection.responseCode + ".")
            }
            if (!connection.url.host.equals(URL(baseUrl).host, ignoreCase = true)) {
                throw IllegalStateException("The update service redirected to an untrusted host.")
            }
            val body = connection.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
            return parseManifest(body)
        } finally { connection.disconnect() }
    }

    private fun parseManifest(raw: String): NexusGameManifest {
        val json = try {
            JSONObject(raw)
        } catch (error: Exception) {
            throw IllegalStateException("The update server did not return a valid JSON manifest.", error)
        }
        val version = json.optString("version")
        require(version.isNotBlank()) { "The update manifest has no version." }
        val array = json.optJSONArray("assets") ?: throw IllegalStateException("The update manifest has no asset list.")
        require(array.length() <= MAX_ASSET_COUNT) { "The update manifest contains too many files." }
        val assets = ArrayList<NexusGameAsset>(array.length())
        val seen = HashSet<String>()
        var total = 0L

        for (index in 0 until array.length()) {
            val item = array.getJSONObject(index)
            val rawPath = item.getString("url")
            require(rawPath.startsWith("/") && !rawPath.startsWith("//")) { "Invalid asset path." }
            val path = rawPath.removePrefix("/")
            require(isSafePath(path)) { "Unsafe asset path." }
            require(seen.add(path)) { "Duplicate asset path." }

            val cacheUrl = item.optString("cacheUrl", rawPath)
            val parsedUrl = Uri.parse(cacheUrl)
            require(cacheUrl.startsWith("/") && !cacheUrl.startsWith("//") &&
                parsedUrl.scheme == null && parsedUrl.authority == null &&
                parsedUrl.path == rawPath && parsedUrl.path?.split("/")?.none { it == ".." } == true
            ) { "Invalid asset download URL." }

            val size = item.optLong("size", -1L)
            require(size in 0..MAX_ASSET_BYTES) { "Invalid asset size." }
            val hash = item.getString("sha256").lowercase(Locale.US)
            require(hash.matches(Regex("^[a-f0-9]{64}$"))) { "Invalid asset checksum." }
            total += size
            require(total <= MAX_UPDATE_BYTES) { "The game update is too large." }
            assets += NexusGameAsset(path, cacheUrl, size, hash)
        }
        require(assets.any { it.path == "index.html" }) { "The update is missing index.html." }
        return NexusGameManifest(version, assets, raw)
    }

    private fun downloadAndVerify(asset: NexusGameAsset, destination: File, isCancelled: () -> Boolean, onProgress: (Long) -> Unit) {
        val connection = URL(baseUrl + asset.cacheUrl).openConnection() as HttpURLConnection
        connection.requestMethod = "GET"
        connection.instanceFollowRedirects = true
        connection.useCaches = false
        connection.connectTimeout = 20000
        connection.readTimeout = 90000
        connection.setRequestProperty("Accept-Encoding", "identity")
        connection.setRequestProperty("Cache-Control", "no-cache")
        try {
            if (connection.responseCode != HttpURLConnection.HTTP_OK) {
                throw IllegalStateException("Could not download " + asset.path + " (HTTP " + connection.responseCode + ").")
            }
            if (!connection.url.host.equals(URL(baseUrl).host, ignoreCase = true)) {
                throw IllegalStateException("The update service redirected to an untrusted host.")
            }
            val digest = MessageDigest.getInstance("SHA-256")
            var written = 0L
            connection.inputStream.buffered().use { input ->
                FileOutputStream(destination).buffered().use { output ->
                    val buffer = ByteArray(DEFAULT_BUFFER_SIZE)
                    while (true) {
                        if (isCancelled()) throw InterruptedException("Update cancelled")
                        val count = input.read(buffer)
                        if (count < 0) break
                        written += count
                        if (written > MAX_ASSET_BYTES || written > asset.size) {
                            throw IllegalStateException("Invalid downloaded size for " + asset.path + ".")
                        }
                        digest.update(buffer, 0, count)
                        output.write(buffer, 0, count)
                        onProgress(written)
                    }
                }
            }
            require(written == asset.size) { "Downloaded size did not match for " + asset.path + "." }
            val actual = digest.digest().joinToString("") { "%02x".format(it) }
            require(actual == asset.sha256) { "Checksum verification failed for " + asset.path + "." }
        } catch (error: Exception) {
            destination.delete()
            throw error
        } finally { connection.disconnect() }
    }

    private fun resetOverlayWhenApkChanges() {
        val info = appContext.packageManager.getPackageInfo(appContext.packageName, 0)
        val versionCode = if (Build.VERSION.SDK_INT >= 28) info.longVersionCode else {
            @Suppress("DEPRECATION")
            info.versionCode.toLong()
        }
        val prefs = appContext.getSharedPreferences("nexus-game-update", Context.MODE_PRIVATE)
        if (prefs.getLong("apk-version-code", -1L) != versionCode) {
            updateRoot.deleteRecursively()
            updateRoot.mkdirs()
            prefs.edit().putLong("apk-version-code", versionCode).apply()
        }
    }

    private fun replaceFile(source: File, destination: File) {
        destination.parentFile?.mkdirs()
        try {
            java.nio.file.Files.move(source.toPath(), destination.toPath(),
                java.nio.file.StandardCopyOption.REPLACE_EXISTING,
                java.nio.file.StandardCopyOption.ATOMIC_MOVE)
        } catch (_: Exception) {
            if (destination.exists() && !destination.delete()) throw IllegalStateException("Could not replace installed manifest.")
            if (!source.renameTo(destination)) throw IllegalStateException("Could not save installed manifest.")
        }
    }

    private fun isSafePath(path: String): Boolean {
        if (path.isBlank() || path.startsWith("/") || path.contains('\\') || path.contains('\u0000')) return false
        return path.split("/").none { it.isBlank() || it == "." || it == ".." }
    }

    companion object {
        private const val TAG = "NEXUS-RP-Updater"
        private const val MAX_ASSET_COUNT = 20000
        private const val MAX_ASSET_BYTES = 400L * 1024L * 1024L
        private const val MAX_UPDATE_BYTES = 1024L * 1024L * 1024L
    }
}
