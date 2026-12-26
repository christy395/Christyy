package com.nexusrp.mobile

import android.annotation.SuppressLint
import android.app.AlertDialog
import android.graphics.Color
import android.os.Bundle
import android.util.Log
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.webkit.WebViewAssetLoader
import java.io.ByteArrayInputStream
import java.io.FileInputStream
import java.io.FileNotFoundException
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

private const val APP_ASSET_DOMAIN = "appassets.androidplatform.net"
private const val GAME_HOME_URL = "https://$APP_ASSET_DOMAIN/index.html"
private const val UPDATE_CHECK_INTERVAL_MS = 60_000L

class MainActivity : android.app.Activity() {
    private lateinit var gameView: WebView
    private lateinit var gameUpdater: GameAssetUpdater
    private val updateExecutor = Executors.newSingleThreadExecutor()
    private val updateCheckRunning = AtomicBoolean(false)
    @Volatile private var updatePromptShowing = false
    private var lastUpdateCheckAt = 0L

    private fun errorResponse(status: Int, reason: String, message: String): WebResourceResponse =
        WebResourceResponse("text/plain", "utf-8", status, reason,
            mapOf("Cache-Control" to "no-store"), ByteArrayInputStream(message.toByteArray(Charsets.UTF_8)))

    private val assetLoader by lazy {
        WebViewAssetLoader.Builder()
            .setDomain(APP_ASSET_DOMAIN)
            .addPathHandler("/", WebViewAssetLoader.PathHandler { path ->
                val relativePath = path.removePrefix("/")
                if (relativePath.isBlank() || relativePath.split('/').any { it == ".." }) {
                    errorResponse(403, "Forbidden", "Invalid local game asset path.")
                } else {
                    try {
                        val updated = gameUpdater.updatedFile(relativePath)
                        val input = if (updated != null) FileInputStream(updated) else assets.open("game/$relativePath")
                        WebResourceResponse(mimeTypeFor(relativePath), encodingFor(relativePath), input)
                    } catch (_: FileNotFoundException) {
                        errorResponse(404, "Game asset not found",
                            "A required NEXUS RP game file is missing from this app build: $relativePath")
                    }
                }
            }).build()
    }

    private inner class NexusAndroidBridge {
        @JavascriptInterface fun isEmbeddedApp(): Boolean = true
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        gameUpdater = GameAssetUpdater(this)
        window.statusBarColor = Color.rgb(7, 17, 24)
        window.navigationBarColor = Color.rgb(7, 17, 24)

        gameView = WebView(this).apply {
            setBackgroundColor(Color.rgb(7, 17, 24))
            setLayerType(android.view.View.LAYER_TYPE_HARDWARE, null)
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false
            overScrollMode = android.view.View.OVER_SCROLL_NEVER
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = true
            settings.loadsImagesAutomatically = true
            settings.mediaPlaybackRequiresUserGesture = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.javaScriptCanOpenWindowsAutomatically = false
            settings.setSupportMultipleWindows(false)
            settings.setSupportZoom(false)
            settings.builtInZoomControls = false
            settings.displayZoomControls = false
            settings.cacheMode = android.webkit.WebSettings.LOAD_DEFAULT
            settings.mixedContentMode = android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW
            settings.userAgentString = settings.userAgentString + " NEXUSRP-Android"
            addJavascriptInterface(NexusAndroidBridge(), "NEXUSAndroid")
            webChromeClient = WebChromeClient()
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest): WebResourceResponse? {
                    val uri = request.url
                    if (uri.scheme == "https" && uri.host == APP_ASSET_DOMAIN) {
                        return assetLoader.shouldInterceptRequest(uri)
                            ?: errorResponse(404, "Not Found", "Local game file not found.")
                    }
                    return super.shouldInterceptRequest(view, request)
                }

                override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest): Boolean {
                    val uri = request.url
                    return !(uri.scheme == "https" && uri.host == APP_ASSET_DOMAIN)
                }

                override fun onReceivedError(view: WebView?, request: WebResourceRequest, error: android.webkit.WebResourceError) {
                    super.onReceivedError(view, request, error)
                    if (request.isForMainFrame) {
                        Log.e("NEXUS-RP", "Local game page load failed: " + error.description)
                        Toast.makeText(this@MainActivity, "NEXUS RP could not start. Please reopen the app.", Toast.LENGTH_LONG).show()
                    }
                }

                override fun onReceivedHttpError(view: WebView?, request: WebResourceRequest, response: WebResourceResponse) {
                    super.onReceivedHttpError(view, request, response)
                    if (response.statusCode >= 400) Log.e("NEXUS-RP",
                        "Game asset returned HTTP " + response.statusCode + ": " + request.url.path)
                }

                override fun onRenderProcessGone(view: WebView?, detail: android.webkit.RenderProcessGoneDetail): Boolean {
                    Log.e("NEXUS-RP", "Game renderer exited; crashed=" + detail.didCrash())
                    Toast.makeText(this@MainActivity,
                        "The 3D game ran out of graphics memory. Close other apps and reopen NEXUS RP.",
                        Toast.LENGTH_LONG).show()
                    return true
                }
            }
        }

        setContentView(gameView)
        gameView.loadUrl(GAME_HOME_URL)
    }

    override fun onResume() {
        super.onResume()
        checkForGameUpdate()
    }

    private fun checkForGameUpdate(force: Boolean = false) {
        val now = System.currentTimeMillis()
        if ((!force && now - lastUpdateCheckAt < UPDATE_CHECK_INTERVAL_MS) || updatePromptShowing ||
            !updateCheckRunning.compareAndSet(false, true)) return
        lastUpdateCheckAt = now
        updateExecutor.execute {
            try {
                val update = gameUpdater.checkForUpdate() ?: return@execute
                runOnUiThread {
                    if (isFinishing || isDestroyed || updatePromptShowing) return@runOnUiThread
                    updatePromptShowing = true
                    val prompt = AlertDialog.Builder(this)
                        .setTitle("NEXUS RP update available")
                        .setMessage("A new game update is ready (" + update.manifest.version + "). " +
                            update.changedAssets.size + " changed file(s), " + formatBytes(update.totalBytes) +
                            ". Download the update now? You do not need to reinstall NEXUS RP.")
                        .setPositiveButton("Download update") { _, _ ->
                            updatePromptShowing = false
                            downloadGameUpdate(update)
                        }
                        .setNegativeButton("Later") { _, _ -> updatePromptShowing = false }
                        .setOnCancelListener { updatePromptShowing = false }
                        .create()
                    prompt.setOnDismissListener { updatePromptShowing = false }
                    prompt.show()
                }
            } catch (error: Exception) {
                Log.w("NEXUS-RP-Updater", "Could not check for a game update.", error)
            } finally {
                updateCheckRunning.set(false)
            }
        }
    }

    private fun downloadGameUpdate(update: NexusGameUpdate) {
        val cancelled = AtomicBoolean(false)
        val layout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(48, 20, 48, 8)
        }
        val status = TextView(this).apply {
            text = "Preparing secure game update..."
            textSize = 14f
            setTextColor(Color.WHITE)
        }
        val progress = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            max = 1000
            this.progress = 0
        }
        layout.addView(status)
        layout.addView(progress, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = 18 })

        val dialog = AlertDialog.Builder(this).setTitle("Updating NEXUS RP")
            .setView(layout).setNegativeButton("Cancel", null).create()
        dialog.setCancelable(false)
        dialog.setOnShowListener {
            dialog.getButton(AlertDialog.BUTTON_NEGATIVE).setOnClickListener {
                cancelled.set(true)
                status.text = "Cancelling safely..."
                dialog.getButton(AlertDialog.BUTTON_NEGATIVE).isEnabled = false
            }
        }
        dialog.show()

        updateExecutor.execute {
            try {
                gameUpdater.applyUpdate(update, { cancelled.get() || Thread.currentThread().isInterrupted }) { done, total, file ->
                    val percent = if (total <= 0L) 1000 else ((done * 1000L) / total).toInt().coerceIn(0, 1000)
                    runOnUiThread {
                        if (dialog.isShowing) {
                            progress.progress = percent
                            status.text = formatBytes(done) + " / " + formatBytes(total) +
                                "\n" + file.substringAfterLast('/')
                        }
                    }
                }
                runOnUiThread {
                    if (!isFinishing && !isDestroyed) {
                        dialog.dismiss()
                        AlertDialog.Builder(this)
                            .setTitle("Update downloaded")
                            .setMessage("NEXUS RP game files are updated. Restart the game screen to load the new version.")
                            .setPositiveButton("Restart game") { _, _ ->
                                gameView.clearCache(false)
                            gameView.loadUrl(GAME_HOME_URL + "?gameUpdate=" + System.currentTimeMillis())
                            }
                            .setNegativeButton("Later", null)
                            .show()
                    }
                }
            } catch (error: Exception) {
                Log.e("NEXUS-RP-Updater", "Game update failed.", error)
                runOnUiThread {
                    if (!isFinishing && !isDestroyed) {
                        dialog.dismiss()
                        val wasCancelled = error is InterruptedException || cancelled.get()
                        val detail = (error.message ?: error.javaClass.simpleName).take(500)
                        AlertDialog.Builder(this)
                            .setTitle(if (wasCancelled) "Update cancelled" else "Update failed")
                            .setMessage(
                                if (wasCancelled) "Your existing game files are safe. The update was cancelled."
                                else "Your existing game files are safe and were not replaced.\n\nReason: " + detail
                            )
                            .setPositiveButton(if (wasCancelled) "OK" else "Retry update") { _, _ ->
                                if (!wasCancelled) checkForGameUpdate(force = true)
                            }
                            .setNegativeButton("Close", null)
                            .show()
                    }
                }
            }
        }
    }

    private fun formatBytes(value: Long): String {
        if (value < 1024L) return value.toString() + " B"
        val mb = value / (1024.0 * 1024.0)
        return if (mb >= 1024.0) String.format("%.2f GB", mb / 1024.0)
        else String.format("%.1f MB", mb)
    }

    private fun encodingFor(fileName: String): String? {
        val mime = mimeTypeFor(fileName)
        return if (mime.startsWith("text/") || mime.contains("json") ||
            mime.contains("javascript") || mime.contains("xml")) "utf-8" else null
    }

    private fun mimeTypeFor(fileName: String): String = when {
        fileName.endsWith(".html", true) -> "text/html"
        fileName.endsWith(".json", true) -> "application/json"
        fileName.endsWith(".js", true) || fileName.endsWith(".mjs", true) -> "text/javascript"
        fileName.endsWith(".css", true) -> "text/css"
        fileName.endsWith(".svg", true) -> "image/svg+xml"
        fileName.endsWith(".png", true) -> "image/png"
        fileName.endsWith(".jpg", true) || fileName.endsWith(".jpeg", true) -> "image/jpeg"
        fileName.endsWith(".webp", true) -> "image/webp"
        fileName.endsWith(".woff2", true) -> "font/woff2"
        fileName.endsWith(".ttf", true) -> "font/ttf"
        fileName.endsWith(".wasm", true) -> "application/wasm"
        fileName.endsWith(".xml", true) -> "application/xml"
        else -> "application/octet-stream"
    }

    @Suppress("DEPRECATION")
    override fun onBackPressed() {
        if (::gameView.isInitialized && gameView.canGoBack()) gameView.goBack() else super.onBackPressed()
    }

    override fun onDestroy() {
        updateExecutor.shutdownNow()
        if (::gameView.isInitialized) {
            gameView.stopLoading()
            gameView.destroy()
        }
        super.onDestroy()
    }
}
