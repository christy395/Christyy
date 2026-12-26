package com.nexusrp.mobile

import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.SslErrorHandler
import android.webkit.WebChromeClient
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import android.util.Log
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

class MainActivity : Activity() {
    private val background = Color.rgb(11, 21, 28)
    private val panel = Color.rgb(20, 35, 43)
    private val gold = Color.rgb(197, 165, 117)
    private val mainText = Color.rgb(241, 238, 230)
    private val muted = Color.rgb(164, 179, 178)

    private lateinit var content: FrameLayout
    private lateinit var webView: WebView
    private lateinit var setupPanel: LinearLayout
    private lateinit var addressInput: EditText
    private lateinit var statusText: TextView
    private lateinit var reloadButton: Button
    private var currentHost: String? = null
    private var activeGameUrl: String? = null
    private var rendererRecoveryCount = 0
    private val updateExecutor = Executors.newSingleThreadExecutor()

    private val preferences by lazy {
        getSharedPreferences("nexus-rp-mobile", MODE_PRIVATE)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = background
        window.navigationBarColor = background
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
        buildInterface()
        checkForUpdates()

        val saved = preferences.getString("game_url", null)
            ?.takeIf { validateGameUrl(it) != null }
        val configured = BuildConfig.DEFAULT_GAME_URL
            .takeIf { it.isNotBlank() && validateGameUrl(it) != null }
        val startUrl = saved ?: configured

        if (startUrl != null) {
            addressInput.setText(startUrl)
            openGame(startUrl, save = saved == null)
        } else {
            showServerSetup()
        }
    }

    private fun checkForUpdates() {
        updateExecutor.execute {
            var connection: HttpURLConnection? = null
            try {
                val activeConnection = (URL("https://github.com/christy395/Christyy/releases/download/android-latest/nexus-update.json").openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 6000
                    readTimeout = 6000
                    setRequestProperty("Accept", "application/json")
                    setRequestProperty("Cache-Control", "no-cache")
                    setRequestProperty("User-Agent", "NEXUS-RP-Android")
                }
                connection = activeConnection
                if (activeConnection.responseCode != HttpURLConnection.HTTP_OK) return@execute
                val metadata = JSONObject(activeConnection.inputStream.bufferedReader().use { it.readText() })
                val latestCode = metadata.optInt("versionCode", 0)
                val latestName = metadata.optString("versionName", "")
                val downloadUrl = metadata.optString("downloadUrl", "")
                val downloadUri = runCatching { Uri.parse(downloadUrl) }.getOrNull()
                if (latestCode <= BuildConfig.VERSION_CODE || latestName.isBlank() ||
                    downloadUri == null || downloadUri.scheme != "https" || downloadUri.host != "github.com"
                ) return@execute

                runOnUiThread {
                    if (isFinishing || isDestroyed) return@runOnUiThread
                    AlertDialog.Builder(this)
                        .setTitle("NEXUS RP update available")
                        .setMessage("Version $latestName is ready to download.\n\nDownload the new update to get the latest NEXUS RP improvements and fixes.")
                        .setPositiveButton("Download update") { _, _ ->
                            runCatching {
                                startActivity(Intent(Intent.ACTION_VIEW, downloadUri))
                            }.onFailure {
                                Toast.makeText(this, "Could not open the update download.", Toast.LENGTH_LONG).show()
                            }
                        }
                        .setNegativeButton("Later", null)
                        .setCancelable(true)
                        .show()
                }
            } catch (error: Exception) {
                Log.w("NEXUS-RP", "Update check unavailable", error)
            } finally {
                connection?.disconnect()
            }
        }
    }

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density).toInt()

    private fun buildInterface() {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(background)
        }
        setContentView(root)

        val toolbar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(18), dp(12), dp(12), dp(12))
            setBackgroundColor(panel)
        }

        val brandColumn = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f
            )
        }
        brandColumn.addView(TextView(this).apply {
            text = "NEXUS RP"
            textSize = 17f
            setTextColor(mainText)
            typeface = Typeface.create("sans-serif", Typeface.BOLD)
            letterSpacing = 0.12f
        })
        brandColumn.addView(TextView(this).apply {
            text = "ONLINE ROLEPLAY CITY"
            textSize = 9f
            setTextColor(muted)
            letterSpacing = 0.16f
        })
        toolbar.addView(brandColumn)

        reloadButton = makeButton("RELOAD", isSecondary = true).apply {
            visibility = View.GONE
            setOnClickListener {
                if (webView.url != null) webView.reload()
            }
        }
        toolbar.addView(
            reloadButton,
            LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, dp(42)
            )
        )

        val serverButton = makeButton("SERVER", isSecondary = true).apply {
            setOnClickListener { showServerSetup() }
        }
        val serverParams = LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, dp(42)
        ).apply { marginStart = dp(7) }
        toolbar.addView(serverButton, serverParams)
        root.addView(toolbar)

        statusText = TextView(this).apply {
            text = "Ready"
            textSize = 10f
            setTextColor(muted)
            setPadding(dp(18), dp(6), dp(18), dp(6))
            setBackgroundColor(background)
        }
        root.addView(statusText)

        content = FrameLayout(this).apply { setBackgroundColor(background) }
        root.addView(
            content,
            LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f
            )
        )

        webView = WebView(this)
        configureWebView()
        content.addView(
            webView,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        )

        setupPanel = createSetupPanel()
        content.addView(
            setupPanel,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        )
    }

    private fun createSetupPanel(): LinearLayout {
        val wrapper = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(26), dp(28), dp(26), dp(36))
            setBackgroundColor(background)
        }
        val scroll = android.widget.ScrollView(this)
        val column = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(0, dp(8), 0, dp(8))
        }

        column.addView(TextView(this).apply {
            text = "PLAYER ACCESS"
            textSize = 10f
            letterSpacing = 0.18f
            setTextColor(gold)
            typeface = Typeface.DEFAULT_BOLD
        })
        column.addView(TextView(this).apply {
            text = "Connect to your city."
            textSize = 30f
            setTextColor(mainText)
            typeface = Typeface.create("sans-serif", Typeface.NORMAL)
            setPadding(0, dp(13), 0, dp(10))
        })
        column.addView(TextView(this).apply {
            text = "Enter the HTTPS address of the NEXUS RP game. The game, account screen and city files will load from that server."
            textSize = 14f
            setTextColor(muted)
            setLineSpacing(dp(4).toFloat(), 1f)
        })

        column.addView(TextView(this).apply {
            text = "GAME WEBSITE ADDRESS"
            textSize = 10f
            letterSpacing = 0.1f
            setTextColor(mainText)
            typeface = Typeface.DEFAULT_BOLD
            setPadding(0, dp(28), 0, dp(8))
        })
        addressInput = EditText(this).apply {
            hint = "https://your-game-domain.com"
            setHintTextColor(Color.rgb(109, 128, 132))
            setTextColor(mainText)
            textSize = 14f
            singleLine = true
            inputType = android.text.InputType.TYPE_CLASS_TEXT or
                android.text.InputType.TYPE_TEXT_VARIATION_URI
            setPadding(dp(14), dp(13), dp(14), dp(13))
            setBackgroundColor(panel)
            isSelectAllOnFocus = true
        }
        column.addView(
            addressInput,
            LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(52)
            )
        )

        column.addView(
            makeButton("CONNECT TO NEXUS RP").apply {
                setOnClickListener {
                    val url = validateGameUrl(addressInput.text?.toString().orEmpty())
                    if (url == null) {
                        Toast.makeText(
                            this@MainActivity,
                            "Enter a valid HTTPS game address.",
                            Toast.LENGTH_LONG
                        ).show()
                    } else {
                        openGame(url, save = true)
                    }
                }
            },
            LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(50)
            ).apply { topMargin = dp(14) }
        )

        column.addView(TextView(this).apply {
            text = "The first launch needs an internet connection to download the map and game files. Your game account is created on the NEXUS RP sign-in screen."
            textSize = 11f
            setTextColor(muted)
            setLineSpacing(dp(3).toFloat(), 1f)
            setPadding(0, dp(18), 0, 0)
        })

        scroll.addView(
            column,
            ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
        )
        wrapper.addView(
            scroll,
            LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
        )
        return wrapper
    }

    private fun makeButton(label: String, isSecondary: Boolean = false): Button {
        return Button(this).apply {
            text = label
            textSize = if (isSecondary) 10f else 12f
            isAllCaps = false
            typeface = Typeface.create("sans-serif", Typeface.BOLD)
            setTextColor(if (isSecondary) mainText else Color.rgb(25, 30, 29))
            setBackgroundColor(if (isSecondary) Color.rgb(43, 61, 68) else gold)
            minimumHeight = dp(42)
            minHeight = dp(42)
            setPadding(dp(13), 0, dp(13), 0)
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView() {
        webView.setBackgroundColor(background)
        webView.overScrollMode = View.OVER_SCROLL_NEVER
        webView.isVerticalScrollBarEnabled = false
        webView.isHorizontalScrollBarEnabled = false
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            cacheMode = WebSettings.LOAD_DEFAULT
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            allowFileAccess = false
            allowContentAccess = false
            javaScriptCanOpenWindowsAutomatically = false
            setSupportMultipleWindows(false)
            mediaPlaybackRequiresUserGesture = true
            safeBrowsingEnabled = true
            builtInZoomControls = false
            displayZoomControls = false
        }
        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, false)
        webView.webChromeClient = WebChromeClient()
        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest
            ): Boolean {
                val destination = request.url
                if (isCurrentGameOrigin(destination)) return false

                if (destination.scheme == "https") {
                    runCatching {
                        startActivity(Intent(Intent.ACTION_VIEW, destination))
                    }.onFailure {
                        Toast.makeText(
                            this@MainActivity,
                            "Could not open that link.",
                            Toast.LENGTH_SHORT
                        ).show()
                    }
                }
                return true
            }

            override fun onPageStarted(
                view: WebView?,
                url: String?,
                favicon: android.graphics.Bitmap?
            ) {
                statusText.text = "Connecting to NEXUS RP…"
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                statusText.text = "NEXUS RP · Connected"
                reloadButton.visibility = View.VISIBLE
                rendererRecoveryCount = 0
            }

            override fun onRenderProcessGone(
                view: WebView?,
                detail: RenderProcessGoneDetail?
            ): Boolean {
                statusText.text = "Game view stopped · Recovering…"
                val urlToRestore = activeGameUrl
                runCatching {
                    (view?.parent as? ViewGroup)?.removeView(view)
                    view?.destroy()
                }

                if (!isFinishing && !isDestroyed && rendererRecoveryCount < 1) {
                    rendererRecoveryCount++
                    webView = WebView(this@MainActivity)
                    configureWebView()
                    content.addView(
                        webView, 0,
                        FrameLayout.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT,
                            ViewGroup.LayoutParams.MATCH_PARENT
                        )
                    )
                    if (urlToRestore != null) {
                        webView.postDelayed({
                            if (!isFinishing && !isDestroyed) webView.loadUrl(urlToRestore)
                        }, 350)
                    } else {
                        statusText.text = "Game view stopped · Tap SERVER to reconnect"
                    }
                } else {
                    statusText.text = "Game view stopped again · Tap SERVER to reconnect"
                    reloadButton.visibility = View.GONE
                }
                return true
            }

            override fun onReceivedHttpError(
                view: WebView?,
                request: WebResourceRequest?,
                errorResponse: android.webkit.WebResourceResponse?
            ) {
                if (request?.isForMainFrame == true) {
                    statusText.text = "Server error · HTTP ${errorResponse?.statusCode ?: "unknown"}"
                }
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                if (request?.isForMainFrame == true) {
                    statusText.text = "Connection problem · Check your internet or server address"
                    Toast.makeText(
                        this@MainActivity,
                        "NEXUS RP could not load. Check your connection and try again.",
                        Toast.LENGTH_LONG
                    ).show()
                }
            }

            override fun onReceivedSslError(
                view: WebView?,
                handler: SslErrorHandler?,
                error: android.net.http.SslError?
            ) {
                handler?.cancel()
                statusText.text = "Secure connection failed"
            }
        }
        webView.setDownloadListener { url, _, _, _, _ ->
            val downloadUri = runCatching { Uri.parse(url) }.getOrNull()
            if (downloadUri?.scheme == "https") {
                runCatching { startActivity(Intent(Intent.ACTION_VIEW, downloadUri)) }
            }
        }
    }

    private fun isCurrentGameOrigin(uri: Uri): Boolean {
        val hostMatches = uri.host?.equals(currentHost, ignoreCase = true) == true
        val port = if (uri.port == -1) 443 else uri.port
        return uri.scheme == "https" && hostMatches && port == 443
    }

    private fun validateGameUrl(raw: String): String? {
        val entered = raw.trim()
        if (entered.isEmpty()) return null
        val candidate = if (entered.contains("://")) entered else "https://$entered"
        val uri = runCatching { Uri.parse(candidate) }.getOrNull() ?: return null

        if (uri.scheme != "https" || uri.host.isNullOrBlank()) return null
        if (uri.userInfo != null || uri.query != null || uri.fragment != null) return null
        if (!uri.path.isNullOrEmpty() && uri.path != "/") return null
        if (uri.port != -1 && uri.port != 443) return null

        val host = uri.host ?: return null
        if (host.any { it.isWhitespace() }) return null
        return "https://$host"
    }

    private fun openGame(rawUrl: String, save: Boolean) {
        val url = validateGameUrl(rawUrl)
        if (url == null) {
            showServerSetup()
            Toast.makeText(
                this,
                "Enter a valid HTTPS game address.",
                Toast.LENGTH_LONG
            ).show()
            return
        }

        val uri = Uri.parse(url)
        currentHost = uri.host
        activeGameUrl = url
        if (save) preferences.edit().putString("game_url", url).apply()
        addressInput.setText(url)
        setupPanel.visibility = View.GONE
        webView.visibility = View.VISIBLE
        statusText.text = "Connecting to NEXUS RP…"
        reloadButton.visibility = View.VISIBLE
        webView.loadUrl(url)
    }

    private fun showServerSetup() {
        webView.stopLoading()
        webView.visibility = View.GONE
        setupPanel.visibility = View.VISIBLE
        reloadButton.visibility = View.GONE
        statusText.text = "Set your game address"
        val saved = preferences.getString("game_url", null)
        if (saved != null) addressInput.setText(saved)
        addressInput.clearFocus()
    }

    @Deprecated("Deprecated in Android API 33; retained for compatibility.")
    override fun onBackPressed() {
        if (setupPanel.visibility == View.VISIBLE) {
            if (webView.url != null) {
                setupPanel.visibility = View.GONE
                webView.visibility = View.VISIBLE
                statusText.text = "NEXUS RP"
                reloadButton.visibility = View.VISIBLE
            } else {
                super.onBackPressed()
            }
        } else if (webView.canGoBack()) {
            webView.goBack()
        } else {
            showServerSetup()
        }
    }

    override fun onDestroy() {
        updateExecutor.shutdownNow()
        webView.stopLoading()
        webView.loadUrl("about:blank")
        webView.destroy()
        super.onDestroy()
    }
}
