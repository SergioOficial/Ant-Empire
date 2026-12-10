package com.sergiodev.antempire

import android.app.Activity
import android.os.Bundle
import android.view.View
import android.view.WindowManager
import android.graphics.Color
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient

class MainActivity : Activity() {
    private lateinit var gameView: WebView

    @Suppress("DEPRECATION")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.decorView.systemUiVisibility = (
            View.SYSTEM_UI_FLAG_FULLSCREEN or
                View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
            )
        window.statusBarColor = Color.BLACK
        window.navigationBarColor = Color.BLACK
        window.setBackgroundDrawableResource(android.R.color.black)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON or WindowManager.LayoutParams.FLAG_FULLSCREEN)

        gameView = WebView(this).apply {
            setBackgroundColor(Color.rgb(17, 24, 15))
            setPadding(0, 0, 0, 0)
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = true
            settings.allowContentAccess = false
            settings.mediaPlaybackRequiresUserGesture = false
            settings.cacheMode = WebSettings.LOAD_DEFAULT
            settings.useWideViewPort = true
            settings.loadWithOverviewMode = false
            webViewClient = WebViewClient()
            webChromeClient = WebChromeClient()
        }

        setContentView(gameView)
        gameView.loadUrl("file:///android_asset/index.html")
    }

    override fun onPause() {
        if (::gameView.isInitialized) {
            gameView.evaluateJavascript(
                "document.dispatchEvent(new Event('antapphide'));",
                null
            )
            gameView.onPause()
        }
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        if (::gameView.isInitialized) {
            gameView.onResume()
            gameView.evaluateJavascript(
                "document.dispatchEvent(new Event('antappshow'));",
                null
            )
        }
    }

    override fun onDestroy() {
        if (::gameView.isInitialized) {
            gameView.evaluateJavascript(
                "document.dispatchEvent(new Event('antapphide'));",
                null
            )
            gameView.stopLoading()
            gameView.loadUrl("about:blank")
            gameView.destroy()
        }
        super.onDestroy()
    }
}
