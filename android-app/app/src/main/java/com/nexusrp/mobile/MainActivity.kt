package com.nexusrp.mobile

import android.annotation.SuppressLint
import android.app.AlertDialog
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.view.Gravity
import android.util.Log
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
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
    private var gameLoaded = false
    private val initialInstallRunning = AtomicBoolean(false)
    private var firstInstallStatus: TextView? = null
    private var firstInstallDetail: TextView? = null
    private var firstInstallProgress: ProgressBar? = null
    private var firstInstallButton: Button? = null

    private fun errorResponse(status: Int, reason: String, message: String): WebResourceResponse =
        WebResourceResponse("text/plain", "utf-8", status, reason,
            mapOf("Cache-Control" to "no-store"), ByteArrayInputStream(message.toByteArray(Charsets.UTF_8)))

    private val assetLoader by lazy {
        WebViewAssetLoader.Builder()
            .setDomain(APP_ASSET_DOMAIN)
            .addPathHandler("/", WebViewAssetLoader.PathHandler { path ->
                val requestedPath = path.removePrefix("/")
                val candidates = when {
                    requestedPath.isBlank() -> listOf("index.html")
                    requestedPath.endsWith("/") -> listOf(requestedPath + "index.html")
                    !requestedPath.substringAfterLast('/').contains('.') -> listOf("$requestedPath/index.html", requestedPath)
                    else -> listOf(requestedPath)
                }
                if (candidates.any { candidate ->
                        candidate.startsWith("/") || candidate.contains('\\') ||
                            candidate.split('/').any { it.isBlank() || it == "." || it == ".." }
                    }) {
                    errorResponse(403, "Forbidden", "Invalid local game asset path.")
                } else {
                    var resolvedPath: String? = null
                    var input: java.io.InputStream? = null
                    for (candidate in candidates) {
                        val updated = gameUpdater.updatedFile(candidate)
                        if (updated != null) {
                            input = FileInputStream(updated)
                            resolvedPath = candidate
                            break
                        }
                        try {
                            input = assets.open("game/$candidate")
                            resolvedPath = candidate
                            break
                        } catch (_: FileNotFoundException) {
                            // Try the next safe candidate, e.g. an extensionless directory route.
                        }
                    }
                    if (input == null || resolvedPath == null) {
                        errorResponse(404, "Game asset not found",
                            "A required NEXUS RP game file is missing: $requestedPath")
                    } else {
                        WebResourceResponse(mimeTypeFor(resolvedPath), encodingFor(resolvedPath), input)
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

        if (gameUpdater.hasInstalledGame()) {
            openInstalledGame()
        } else {
            showFirstInstallScreen()
            startInitialInstall()
        }
    }

    override fun onResume() {
        super.onResume()
        if (gameLoaded) checkForGameUpdate()
    }

    private fun openInstalledGame() {
        if (!gameUpdater.hasInstalledGame()) {
            showFirstInstallScreen("The city package is not installed yet.")
            return
        }
        gameLoaded = true
        setContentView(gameView)
        gameView.loadUrl(GAME_HOME_URL)
    }

    private fun showFirstInstallScreen(error: String? = null) {
        val density = resources.displayMetrics.density
        fun dp(value: Int): Int = (value * density).toInt()
        fun text(value: String, size: Float, color: Int, bold: Boolean = false): TextView =
            TextView(this).apply {
                this.text = value
                textSize = size
                setTextColor(color)
                gravity = Gravity.CENTER
                if (bold) typeface = Typeface.DEFAULT_BOLD
            }

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dp(26), dp(28), dp(26), dp(28))
            setBackgroundColor(Color.rgb(8, 10, 26))
        }
        root.addView(text("NEXUS RP", 30f, Color.WHITE, true),
            LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT))
        root.addView(text("YOUR CITY. YOUR STORY.", 11f, Color.rgb(185, 171, 255), true),
            LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(9)
            })

        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(dp(22), dp(24), dp(22), dp(22))
            background = GradientDrawable().apply {
                setColor(Color.rgb(20, 23, 48))
                cornerRadius = dp(20).toFloat()
                setStroke(dp(1), Color.rgb(76, 65, 133))
            }
        }
        root.addView(card, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
            topMargin = dp(34)
        })
        card.addView(text("INSTALLING THE CITY", 17f, Color.WHITE, true))
        card.addView(text("Map  •  buildings  •  characters  •  vehicles  •  textures",
            13f, Color.rgb(190, 190, 214)),
            LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(12)
            })

        firstInstallStatus = text(error ?: "Preparing the game world…", 14f, Color.WHITE, true)
        card.addView(firstInstallStatus, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
            topMargin = dp(25)
        })
        firstInstallProgress = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            max = 1000
            progress = 0
            progressTintList = android.content.res.ColorStateList.valueOf(Color.rgb(147, 119, 255))
            progressBackgroundTintList = android.content.res.ColorStateList.valueOf(Color.rgb(55, 55, 83))
        }
        card.addView(firstInstallProgress, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(12)).apply {
            topMargin = dp(14)
        })
        firstInstallDetail = text(
            if (error == null) "The first install downloads and verifies the current world package. Your files stay on this device for future launches."
            else "Check your internet connection and available storage, then retry. Existing installed files are kept safe.",
            12f, Color.rgb(171, 171, 199)
        )
        card.addView(firstInstallDetail, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
            topMargin = dp(16)
        })
        firstInstallButton = Button(this).apply {
            text = if (error == null) "DOWNLOADING…" else "RETRY DOWNLOAD"
            isAllCaps = false
            textSize = 14f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.WHITE)
            background = GradientDrawable().apply {
                setColor(Color.rgb(110, 83, 221))
                cornerRadius = dp(12).toFloat()
            }
            isEnabled = error != null && !initialInstallRunning.get()
            setOnClickListener { startInitialInstall() }
        }
        card.addView(firstInstallButton, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(50)).apply {
            topMargin = dp(22)
        })
        root.addView(text("No Google sign-in or Play Services required. Online play needs internet.",
            11f, Color.rgb(132, 132, 162)),
            LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(22)
            })
        setContentView(root)
    }

    private fun startInitialInstall() {
        if (!initialInstallRunning.compareAndSet(false, true)) return
        firstInstallButton?.apply {
            isEnabled = false
            text = "DOWNLOADING…"
        }
        firstInstallStatus?.text = "Checking the game package…"
        firstInstallDetail?.text = "Connecting to the NEXUS RP asset server."

        updateExecutor.execute {
            try {
                val update = gameUpdater.checkForUpdate()
                if (update == null) {
                    if (!gameUpdater.hasInstalledGame()) {
                        throw IllegalStateException("The server has not published the game world package.")
                    }
                    runOnUiThread {
                        initialInstallRunning.set(false)
                        openInstalledGame()
                    }
                    return@execute
                }

                gameUpdater.ensureFreeSpace(update.totalBytes)
                runOnUiThread {
                    firstInstallStatus?.text = "Downloading the city and character data…"
                    firstInstallDetail?.text = "Package size: " + formatBytes(update.totalBytes) +
                        "  •  " + update.changedAssets.size + " files"
                }

                var lastUiUpdate = 0L
                gameUpdater.applyUpdate(update, { Thread.currentThread().isInterrupted }) { done, total, file ->
                    val now = android.os.SystemClock.elapsedRealtime()
                    if (done >= total || now - lastUiUpdate >= 180L) {
                        lastUiUpdate = now
                        val percent = if (total <= 0L) 1000 else ((done * 1000L) / total).toInt().coerceIn(0, 1000)
                        val category = when {
                            file.startsWith("data/") || file.startsWith("cities/") -> "Downloading map and city world…"
                            file.startsWith("models/") -> "Downloading character and 3D models…"
                            file.startsWith("materials/") || file.startsWith("assets/") -> "Downloading textures and graphics…"
                            else -> "Downloading game files…"
                        }
                        runOnUiThread {
                            firstInstallProgress?.progress = percent
                            firstInstallStatus?.text = category
                            firstInstallDetail?.text = formatBytes(done) + " / " + formatBytes(total) +
                                "\n" + file.substringAfterLast('/')
                        }
                    }
                }
                runOnUiThread {
                    initialInstallRunning.set(false)
                    firstInstallStatus?.text = "City installed. Starting NEXUS RP…"
                    firstInstallProgress?.progress = 1000
                    openInstalledGame()
                }
            } catch (error: Exception) {
                Log.e("NEXUS-RP-Installer", "Initial game download failed.", error)
                runOnUiThread {
                    initialInstallRunning.set(false)
                    val reason = (error.message ?: error.javaClass.simpleName).take(240)
                    showFirstInstallScreen("Game download failed")
                    firstInstallDetail?.text = reason + "\nYour existing game files were not replaced. Tap retry when ready."
                }
            }
        }
    }

    private fun checkForGameUpdate(force: Boolean = false) {
        if (!gameLoaded) return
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
