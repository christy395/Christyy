package com.nexusrp.mobile

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast

/**
 * Native NEXUS RP launcher.
 *
 * The 3D game is hosted online. This app deliberately does not embed a WebView:
 * it hands the game URL to the user's installed browser instead.
 */
class MainActivity : Activity() {
    private val backgroundColor = Color.rgb(11, 21, 28)
    private val panel = Color.rgb(20, 35, 43)
    private val gold = Color.rgb(197, 165, 117)
    private val mainText = Color.rgb(241, 238, 230)
    private val muted = Color.rgb(164, 179, 178)

    private val gameUrl: String
        get() = BuildConfig.DEFAULT_GAME_URL
            .takeIf { it.startsWith("https://") }
            ?: "https://nexus-rp.pages.dev"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = backgroundColor
        window.navigationBarColor = backgroundColor
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
        buildLauncher()
    }

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density).toInt()

    private fun buildLauncher() {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dp(26), dp(30), dp(26), dp(26))
            setBackgroundColor(backgroundColor)
        }

        val top = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dp(20), dp(30), dp(20), dp(30))
            setBackgroundColor(panel)
        }

        top.addView(TextView(this).apply {
            text = "NEXUS RP"
            textSize = 30f
            letterSpacing = 0.14f
            gravity = Gravity.CENTER
            setTextColor(gold)
            typeface = Typeface.create("sans-serif", Typeface.BOLD)
        }, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        ))

        top.addView(TextView(this).apply {
            text = "YOUR CITY. YOUR STORY."
            textSize = 11f
            letterSpacing = 0.18f
            gravity = Gravity.CENTER
            setTextColor(mainText)
            setPadding(0, dp(10), 0, dp(26))
        })

        top.addView(TextView(this).apply {
            text = "Welcome to NEXUS RP"
            textSize = 23f
            gravity = Gravity.CENTER
            setTextColor(mainText)
            typeface = Typeface.create("sans-serif", Typeface.BOLD)
        })

        top.addView(TextView(this).apply {
            text = "Enter the city, create your character and start your roleplay journey."
            textSize = 14f
            gravity = Gravity.CENTER
            setTextColor(muted)
            setLineSpacing(dp(4).toFloat(), 1f)
            setPadding(0, dp(12), 0, dp(28))
        })

        val play = Button(this).apply {
            text = "PLAY NEXUS RP"
            textSize = 15f
            isAllCaps = false
            typeface = Typeface.create("sans-serif", Typeface.BOLD)
            setTextColor(Color.rgb(25, 30, 29))
            setBackgroundColor(gold)
            minimumHeight = dp(54)
            minHeight = dp(54)
            setOnClickListener { openGame() }
        }
        top.addView(play, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(54)
        ))

        root.addView(top, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        ))

        root.addView(TextView(this).apply {
            text = "Secure browser launch · Online game · Internet required"
            textSize = 11f
            gravity = Gravity.CENTER
            setTextColor(muted)
            setPadding(0, dp(22), 0, dp(12))
        })

        root.addView(TextView(this).apply {
            text = "NEXUS RP Android Beta ${BuildConfig.VERSION_NAME}"
            textSize = 10f
            gravity = Gravity.CENTER
            setTextColor(Color.rgb(110, 130, 134))
        })

        setContentView(root)
    }

    private fun openGame() {
        val uri = runCatching { Uri.parse(gameUrl) }.getOrNull()
        if (uri == null || uri.scheme != "https" || uri.host.isNullOrBlank()) {
            Toast.makeText(this, "The NEXUS RP game address is invalid.", Toast.LENGTH_LONG).show()
            return
        }

        try {
            startActivity(Intent(Intent.ACTION_VIEW, uri))
        } catch (error: Exception) {
            Toast.makeText(
                this,
                "No browser is available to open NEXUS RP.",
                Toast.LENGTH_LONG
            ).show()
        }
    }
}
