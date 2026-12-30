package com.eastasia.festivalwidget

import android.Manifest
import android.app.Activity
import android.app.AlertDialog
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.graphics.Color
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.widget.FrameLayout
import android.widget.Toast
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import org.json.JSONObject

class MainActivity : Activity() {

    companion object {
        private const val REQ_POST_NOTIFICATIONS = 3001

        @Volatile
        var isForeground: Boolean = false
            private set
    }

    private lateinit var rootLayout: FrameLayout
    private var webView: WebView? = null
    private var webReady = false
    private var pendingStartOverlayAfterSettings = false
    private var safeTopDp = 24
    private var safeBottomDp = 12
    private var stateReceiverRegistered = false
    private lateinit var tilt: TiltSensor

    private val stateSyncReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            if (intent?.getStringExtra("source") == "activity") return
            pushStateToWeb()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        configureEdgeToEdge()
        volumeControlStream = AudioManager.STREAM_MUSIC // volume keys act on the music even in a quiet moment

        tilt = TiltSensor(this) { x, y ->
            if (webReady) webView?.evaluateJavascript("window.FestivalApp && window.FestivalApp.setTilt($x, $y);", null)
        }

        rootLayout = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#120203"))
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }
        setContentView(rootLayout)

        setupInsetsListener()
        setupWebView()
        registerStateReceiver()
    }

    private fun configureEdgeToEdge() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        @Suppress("DEPRECATION")
        window.statusBarColor = Color.TRANSPARENT
        @Suppress("DEPRECATION")
        window.navigationBarColor = Color.TRANSPARENT

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            val lp = window.attributes
            lp.layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            window.attributes = lp
        }

        WindowInsetsControllerCompat(window, window.decorView).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }
    }

    private fun setupInsetsListener() {
        val density = resources.displayMetrics.density.coerceAtLeast(1f)
        ViewCompat.setOnApplyWindowInsetsListener(rootLayout) { _, insets ->
            val sysBars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            safeTopDp = (sysBars.top / density).toInt().coerceAtLeast(12)
            safeBottomDp = (sysBars.bottom / density).toInt().coerceAtLeast(8)
            pushSafeInsetsToWeb()
            insets
        }
    }

    private fun setupWebView() {
        val wv = WebViewHelper.createConfiguredWebView(this) {
            webReady = true
            // If the user left while the page was loading, onPause() could not tell it: no music from the background.
            webView?.evaluateJavascript(
                "window.FestivalApp && window.FestivalApp.setScreenAwake($isForeground);",
                null
            )
            pushSafeInsetsToWeb()
            pushStateToWeb()
        }
        wv.addJavascriptInterface(ActivityBridge(), "AndroidHost")
        rootLayout.addView(
            wv,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )
        webView = wv
        wv.loadUrl("${WebViewHelper.BASE_ASSET_URL}?mode=app")
    }

    private fun registerStateReceiver() {
        if (stateReceiverRegistered) return
        ContextCompat.registerReceiver(
            this,
            stateSyncReceiver,
            IntentFilter(WidgetPrefs.ACTION_STATE_CHANGED),
            ContextCompat.RECEIVER_NOT_EXPORTED
        )
        stateReceiverRegistered = true
    }

    private fun pushSafeInsetsToWeb() {
        val wv = webView ?: return
        if (!webReady) return
        wv.post {
            wv.evaluateJavascript(
                "window.FestivalApp && window.FestivalApp.setSafeInsets($safeTopDp, $safeBottomDp);",
                null
            )
        }
    }

    private fun pushStateToWeb() {
        val wv = webView ?: return
        if (!webReady) return
        val json = WidgetPrefs.load(this).toJson(PackRepo.systemLocale().toLanguageTag(), safeTopDp, safeBottomDp)
        val quoted = JSONObject.quote(json)
        wv.post {
            wv.evaluateJavascript(
                "window.FestivalApp && window.FestivalApp.applyHostState($quoted);",
                null
            )
        }
    }

    private fun handleToggleOverlay() {
        if (OverlayService.isRunning) {
            OverlayService.stop(this)
            toast(R.string.toast_overlay_off)
            updateOverlayUiFlag(false)
            return
        }

        if (!Settings.canDrawOverlays(this)) {
            showOverlayPermissionGuideDialog()
            return
        }

        ensureNotificationPermissionAndStartOverlay()
    }

    private fun showOverlayPermissionGuideDialog() {
        val text = PackRepo.localized(this)
        AlertDialog.Builder(this)
            .setTitle(text.getString(R.string.perm_title))
            .setMessage(text.getString(R.string.perm_message, getString(R.string.app_name)))
            .setNegativeButton(text.getString(R.string.perm_later), null)
            .setPositiveButton(text.getString(R.string.perm_go)) { _, _ ->
                pendingStartOverlayAfterSettings = true
                openOverlayPermissionSettings()
            }
            .show()
    }

    private fun openOverlayPermissionSettings() {
        try {
            val intent = Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:$packageName")
            )
            startActivity(intent)
        } catch (_: Exception) {
            try {
                startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION))
            } catch (_: Exception) {
                pendingStartOverlayAfterSettings = false
                toast(R.string.toast_perm_manual, Toast.LENGTH_LONG)
            }
        }
    }

    private fun ensureNotificationPermissionAndStartOverlay() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) {
                ActivityCompat.requestPermissions(
                    this,
                    arrayOf(Manifest.permission.POST_NOTIFICATIONS),
                    REQ_POST_NOTIFICATIONS
                )
                return
            }
        }
        startOverlayNow()
    }

    private fun startOverlayNow() {
        if (!Settings.canDrawOverlays(this)) {
            toast(R.string.toast_overlay_denied)
            return
        }
        WidgetPrefs.setFabHidden(this, false)
        OverlayService.start(this)
        updateOverlayUiFlag(true)
        toast(R.string.toast_overlay_on, Toast.LENGTH_LONG)
    }

    private fun updateOverlayUiFlag(active: Boolean) {
        val wv = webView ?: return
        wv.post {
            wv.evaluateJavascript(
                "window.FestivalApp && window.FestivalApp.setOverlayActive($active);",
                null
            )
        }
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == REQ_POST_NOTIFICATIONS) {
            if (grantResults.isNotEmpty() && grantResults[0] != PackageManager.PERMISSION_GRANTED) {
                toast(R.string.toast_no_notif, Toast.LENGTH_LONG)
            }
            startOverlayNow()
        }
    }

    override fun onResume() {
        super.onResume()
        isForeground = true
        // Immediately pause & hide OverlayService views while MainActivity is in foreground
        // so dual-layer overlapping never happens on screen.
        OverlayService.notifyAppForeground(this, true)

        webView?.onResume()
        tilt.setHostActive(true)
        FestivalAppWidget.updateAll(this)
        if (webReady) {
            webView?.evaluateJavascript(
                "window.FestivalApp && window.FestivalApp.setScreenAwake(true);",
                null
            )
        }

        if (pendingStartOverlayAfterSettings) {
            pendingStartOverlayAfterSettings = false
            if (Settings.canDrawOverlays(this)) {
                ensureNotificationPermissionAndStartOverlay()
            } else {
                toast(R.string.toast_overlay_declined)
            }
        }
        pushStateToWeb()
    }

    override fun onPause() {
        isForeground = false
        tilt.setHostActive(false)
        // Pause Activity's own WebView rendering when leaving app
        if (webReady) {
            webView?.evaluateJavascript(
                "window.FestivalApp && window.FestivalApp.setScreenAwake(false);",
                null
            )
        }
        webView?.onPause()
        // Hand off rendering smoothly to OverlayService + draggable floating button
        OverlayService.notifyAppForeground(this, false)
        super.onPause()
    }

    override fun onDestroy() {
        isForeground = false
        tilt.setHostActive(false)
        if (stateReceiverRegistered) {
            try {
                unregisterReceiver(stateSyncReceiver)
            } catch (_: Exception) {
            }
            stateReceiverRegistered = false
        }
        WebViewHelper.destroySafely(webView)
        webView = null
        super.onDestroy()
    }

    /** Back closes the settings sheet first; only then does it leave the app. */
    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        val wv = webView
        if (wv == null || !webReady) {
            finish()
            return
        }
        wv.evaluateJavascript("!!(window.FestivalApp && window.FestivalApp.onBack())") { handled ->
            if (handled != "true" && !isFinishing) finish()
        }
    }

    private fun toast(resId: Int, length: Int = Toast.LENGTH_SHORT) {
        Toast.makeText(this, PackRepo.localized(this).getString(resId), length).show()
    }

    private inner class ActivityBridge : HostBridge(
        this@MainActivity,
        "activity",
        tilt,
        { Pair(safeTopDp, safeBottomDp) }
    ) {
        @JavascriptInterface
        fun toggleOverlay() {
            main.post { handleToggleOverlay() }
        }

        @JavascriptInterface
        fun shareImage(dataUrl: String, title: String) {
            try {
                val bytes = ShareHelper.decode(dataUrl) ?: throw IllegalArgumentException("not a JPEG data URL")
                val file = ShareHelper.writeCard(this@MainActivity, bytes)
                main.post {
                    try {
                        ShareHelper.share(this@MainActivity, file, title)
                    } catch (_: Exception) {
                        toast(R.string.toast_share_failed)
                    }
                }
            } catch (_: Exception) {
                main.post { toast(R.string.toast_share_failed) }
            }
        }
    }
}
