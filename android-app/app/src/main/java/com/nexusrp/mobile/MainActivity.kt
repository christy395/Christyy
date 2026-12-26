package com.nexusrp.mobile

import android.annotation.SuppressLint
import android.os.Bundle
import android.util.Log
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.webkit.WebViewAssetLoader
import java.io.ByteArrayInputStream
import java.io.FileNotFoundException

private const val APP_ASSET_DOMAIN = "appassets.androidplatform.net"

/**
 * Standalone NEXUS RP Android client.
 *
 * The game page, Three.js engine, Helsinki world data, models, materials and
 * fonts are packaged in the APK and served from a secure local app origin.
 * No hosted game webpage or static game-file server is required at runtime.
 * Accounts, saved progress and live multiplayer still use the online API.
 */
class MainActivity : android.app.Activity() {
    private lateinit var gameView: WebView

    private fun errorResponse(status: Int, reason: String, message: String): WebResourceResponse =
        WebResourceResponse(
            "text/plain",
            "utf-8",
            status,
            reason,
            mapOf("Cache-Control" to "no-store"),
            ByteArrayInputStream(message.toByteArray(Charsets.UTF_8))
        )

    private val assetLoader by lazy {
        WebViewAssetLoader.Builder()
            .setDomain(APP_ASSET_DOMAIN)
            .addPathHandler("/", WebViewAssetLoader.PathHandler { path ->
                val relativePath = path.removePrefix("/")
                if (relativePath.isBlank() || relativePath.split('/').any { it == ".." }) {
                    errorResponse(403, "Forbidden", "Invalid local game asset path.")
                } else {
                    try {
                        val input = assets.open("game/$relativePath")
                        WebResourceResponse(
                            mimeTypeFor(relativePath),
                            encodingFor(relativePath),
                            input
                        )
                    } catch (_: FileNotFoundException) {
                        errorResponse(
                            404,
                            "Game asset not found",
                            "A required NEXUS RP game file is missing from this app build: $relativePath"
                        )
                    }
                }
            })
            .build()
    }

    private inner class NexusAndroidBridge {
        @JavascriptInterface
        fun isEmbeddedApp(): Boolean = true
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = android.graphics.Color.rgb(7, 17, 24)
        window.navigationBarColor = android.graphics.Color.rgb(7, 17, 24)

        gameView = WebView(this).apply {
            setBackgroundColor(android.graphics.Color.rgb(7, 17, 24))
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
                override fun shouldInterceptRequest(
                    view: WebView?,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    val uri = request.url
                    if (uri.scheme == "https" && uri.host == APP_ASSET_DOMAIN) {
                        return assetLoader.shouldInterceptRequest(uri)
                            ?: errorResponse(404, "Not Found", "Local game file not found.")
                    }
                    return super.shouldInterceptRequest(view, request)
                }

                override fun shouldOverrideUrlLoading(
                    view: WebView?,
                    request: WebResourceRequest
                ): Boolean {
                    val uri = request.url
                    // Keep all page navigation inside the packaged game. External
                    // websites are not used as a fallback for missing game assets.
                    return !(uri.scheme == "https" && uri.host == APP_ASSET_DOMAIN)
                }

                override fun onReceivedError(
                    view: WebView?,
                    request: WebResourceRequest,
                    error: android.webkit.WebResourceError
                ) {
                    super.onReceivedError(view, request, error)
                    if (request.isForMainFrame) {
                        Log.e("NEXUS-RP", "Local game page load failed: ${error.description}")
                        Toast.makeText(
                            this@MainActivity,
                            "NEXUS RP could not start. Please reinstall the latest app build.",
                            Toast.LENGTH_LONG
                        ).show()
                    }
                }

                override fun onReceivedHttpError(
                    view: WebView?,
                    request: WebResourceRequest,
                    response: WebResourceResponse
                ) {
                    super.onReceivedHttpError(view, request, response)
                    if (response.statusCode >= 400) {
                        Log.e(
                            "NEXUS-RP",
                            "Game asset returned HTTP ${response.statusCode}: ${request.url.path}"
                        )
                    }
                }

                override fun onRenderProcessGone(
                    view: WebView?,
                    detail: android.webkit.RenderProcessGoneDetail
                ): Boolean {
                    Log.e("NEXUS-RP", "Game renderer exited; crashed=${detail.didCrash()}")
                    Toast.makeText(
                        this@MainActivity,
                        "The 3D game ran out of graphics memory. Close other apps and reopen NEXUS RP.",
                        Toast.LENGTH_LONG
                    ).show()
                    return true
                }
            }
        }

        setContentView(gameView)
        gameView.loadUrl("https://$APP_ASSET_DOMAIN/index.html")
    }

    private fun encodingFor(fileName: String): String? {
        val mime = mimeTypeFor(fileName)
        return if (
            mime.startsWith("text/") ||
            mime.contains("json") ||
            mime.contains("javascript") ||
            mime.contains("xml")
        ) "utf-8" else null
    }

    private fun mimeTypeFor(fileName: String): String = when {
        fileName.endsWith(".html", ignoreCase = true) -> "text/html"
        fileName.endsWith(".json", ignoreCase = true) -> "application/json"
        fileName.endsWith(".js", ignoreCase = true) || fileName.endsWith(".mjs", ignoreCase = true) -> "text/javascript"
        fileName.endsWith(".css", ignoreCase = true) -> "text/css"
        fileName.endsWith(".svg", ignoreCase = true) -> "image/svg+xml"
        fileName.endsWith(".png", ignoreCase = true) -> "image/png"
        fileName.endsWith(".jpg", ignoreCase = true) || fileName.endsWith(".jpeg", ignoreCase = true) -> "image/jpeg"
        fileName.endsWith(".webp", ignoreCase = true) -> "image/webp"
        fileName.endsWith(".woff2", ignoreCase = true) -> "font/woff2"
        fileName.endsWith(".ttf", ignoreCase = true) -> "font/ttf"
        fileName.endsWith(".wasm", ignoreCase = true) -> "application/wasm"
        fileName.endsWith(".xml", ignoreCase = true) -> "application/xml"
        else -> "application/octet-stream"
    }

    @Suppress("DEPRECATION")
    override fun onBackPressed() {
        if (::gameView.isInitialized && gameView.canGoBack()) {
            gameView.goBack()
        } else {
            super.onBackPressed()
        }
    }

    override fun onDestroy() {
        if (::gameView.isInitialized) {
            gameView.stopLoading()
            gameView.destroy()
        }
        super.onDestroy()
    }
}
