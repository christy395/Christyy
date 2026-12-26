package com.nexusrp.mobile

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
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
import java.io.FilterInputStream
import java.net.HttpURLConnection
import java.net.URL

private const val APP_ASSET_DOMAIN = "appassets.androidplatform.net"

/**
 * NEXUS RP Android game client.
 *
 * The HTML/JavaScript game interface is packaged inside the APK and served from
 * AndroidX WebViewAssetLoader's secure local origin. Only large city data and
 * optional 3D models are fetched from the static asset host; accounts and
 * multiplayer continue to use the NEXUS RP API.
 */
class MainActivity : android.app.Activity() {
    private lateinit var gameView: WebView
    private val gameAssetOrigin: String get() = BuildConfig.DEFAULT_GAME_URL.trimEnd('/')

    private val assetLoader by lazy {
        WebViewAssetLoader.Builder()
            .setDomain(APP_ASSET_DOMAIN)
            .addPathHandler("/", WebViewAssetLoader.PathHandler { path ->
                val relativePath = path.removePrefix("/")
                if (relativePath.isBlank() || relativePath.split('/').any { it == ".." }) {
                    null
                } else {
                    try {
                        val input = this@MainActivity.assets.open("game/$relativePath")
                        val mimeType = mimeTypeFor(relativePath)
                        val encoding = if (
                            mimeType.startsWith("text/") ||
                            mimeType.contains("json") ||
                            mimeType.contains("javascript") ||
                            mimeType.contains("xml")
                        ) "utf-8" else null
                        WebResourceResponse(mimeType, encoding, input)
                    } catch (_: java.io.FileNotFoundException) {
                        // Let the request continue to the remote asset fallback below.
                        null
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
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = true
            settings.loadsImagesAutomatically = true
            settings.mediaPlaybackRequiresUserGesture = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.javaScriptCanOpenWindowsAutomatically = false
            settings.setSupportMultipleWindows(false)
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
                    assetLoader.shouldInterceptRequest(uri)?.let { return it }

                    // The app shell is local. Missing city/map/model files are fetched
                    // from the static asset origin without navigating to its website.
                    if (
                        uri.scheme == "https" &&
                        uri.host == APP_ASSET_DOMAIN &&
                        request.method.equals("GET", ignoreCase = true)
                    ) {
                        return fetchRemoteGameAsset(uri)
                    }
                    return super.shouldInterceptRequest(view, request)
                }

                override fun shouldOverrideUrlLoading(
                    view: WebView?,
                    request: WebResourceRequest
                ): Boolean {
                    val uri = request.url
                    if (uri.scheme == "https" && uri.host == APP_ASSET_DOMAIN) return false
                    if (uri.scheme == "https") {
                        openExternal(uri)
                        return true
                    }
                    return true
                }

                override fun onReceivedError(
                    view: WebView?,
                    request: WebResourceRequest,
                    error: android.webkit.WebResourceError
                ) {
                    super.onReceivedError(view, request, error)
                    if (request.isForMainFrame) {
                        Log.e("NEXUS-RP", "Game page load failed: ${error.description}")
                        Toast.makeText(
                            this@MainActivity,
                            "NEXUS RP could not open. Check your internet connection and retry.",
                            Toast.LENGTH_LONG
                        ).show()
                    }
                }

                override fun onRenderProcessGone(
                    view: WebView?,
                    detail: android.webkit.RenderProcessGoneDetail
                ): Boolean {
                    Log.e("NEXUS-RP", "Game renderer exited; crashed=${detail.didCrash()}")
                    Toast.makeText(
                        this@MainActivity,
                        "The 3D game used too much memory. Close other apps and reopen NEXUS RP.",
                        Toast.LENGTH_LONG
                    ).show()
                    return true
                }
            }
        }

        setContentView(gameView)
        gameView.loadUrl("https://$APP_ASSET_DOMAIN/index.html")
    }

    private fun openExternal(uri: Uri) {
        runCatching { startActivity(Intent(Intent.ACTION_VIEW, uri)) }
            .onFailure { Log.w("NEXUS-RP", "Could not open external link", it) }
    }

    private fun fetchRemoteGameAsset(uri: Uri): WebResourceResponse {
        var connection: HttpURLConnection? = null
        return try {
            val target = URL(
                gameAssetOrigin + (uri.encodedPath ?: "/") +
                    (uri.encodedQuery?.let { "?$it" } ?: "")
            )
            connection = (target.openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 15_000
                readTimeout = 120_000
                instanceFollowRedirects = true
                setRequestProperty("Accept", "*/*")
                setRequestProperty("Accept-Encoding", "identity")
                connect()
            }

            val status = connection.responseCode
            val stream = if (status in 200..299) {
                connection.inputStream
            } else {
                connection.errorStream ?: ByteArrayInputStream(ByteArray(0))
            }
            val contentType = connection.contentType.orEmpty()
            val mimeType = contentType.substringBefore(';').trim().ifBlank {
                mimeTypeFor(uri.lastPathSegment.orEmpty())
            }
            val encoding = if (
                mimeType.startsWith("text/") ||
                mimeType.contains("json") ||
                mimeType.contains("javascript") ||
                mimeType.contains("xml")
            ) "utf-8" else null
            val headers = linkedMapOf<String, String>()
            connection.getHeaderField("Cache-Control")?.let { headers["Cache-Control"] = it }
            connection.getHeaderField("ETag")?.let { headers["ETag"] = it }
            connection.getHeaderField("Last-Modified")?.let { headers["Last-Modified"] = it }
            connection.getHeaderField("Content-Length")?.let { headers["Content-Length"] = it }

            val activeConnection = connection
            val managedStream = object : FilterInputStream(stream) {
                override fun close() {
                    try {
                        super.close()
                    } finally {
                        activeConnection.disconnect()
                    }
                }
            }
            WebResourceResponse(
                mimeType,
                encoding,
                status,
                connection.responseMessage?.ifBlank { "OK" } ?: "OK",
                headers,
                managedStream
            )
        } catch (error: Exception) {
            connection?.disconnect()
            Log.w("NEXUS-RP", "Game asset request failed: ${uri.encodedPath}", error)
            WebResourceResponse(
                "text/plain",
                "utf-8",
                503,
                "Service Unavailable",
                mapOf("Cache-Control" to "no-store"),
                ByteArrayInputStream("NEXUS RP asset server is unavailable.".toByteArray())
            )
        }
    }

    private fun mimeTypeFor(fileName: String): String = when {
        fileName.endsWith(".json", ignoreCase = true) -> "application/json"
        fileName.endsWith(".js", ignoreCase = true) -> "text/javascript"
        fileName.endsWith(".css", ignoreCase = true) -> "text/css"
        fileName.endsWith(".svg", ignoreCase = true) -> "image/svg+xml"
        fileName.endsWith(".png", ignoreCase = true) -> "image/png"
        fileName.endsWith(".jpg", ignoreCase = true) || fileName.endsWith(".jpeg", ignoreCase = true) -> "image/jpeg"
        fileName.endsWith(".webp", ignoreCase = true) -> "image/webp"
        fileName.endsWith(".woff2", ignoreCase = true) -> "font/woff2"
        fileName.endsWith(".ttf", ignoreCase = true) -> "font/ttf"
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
