package com.eastasia.festivalwidget

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.hardware.input.InputManager
import android.os.BatteryManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowInsets
import android.view.WindowManager
import android.webkit.WebView
import android.widget.FrameLayout
import android.widget.TextView
import android.widget.Toast
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import org.json.JSONObject

class OverlayService : Service() {

    companion object {
        private const val CHANNEL_ID = "festival_overlay_channel"
        private const val NOTIFICATION_ID = 202701

        private const val BATTERY_PAUSE_PCT = 15
        private const val BATTERY_RESUME_PCT = 20

        /** Interact mode ends by itself after this long without a touch on the effect. */
        private const val INTERACT_IDLE_MS = 30_000L

        const val ACTION_START = "com.eastasia.festivalwidget.OVERLAY_START"
        const val ACTION_STOP = "com.eastasia.festivalwidget.OVERLAY_STOP"
        const val ACTION_NEXT_EFFECT = "com.eastasia.festivalwidget.OVERLAY_NEXT_EFFECT"
        const val ACTION_TOGGLE_PAUSE = "com.eastasia.festivalwidget.OVERLAY_TOGGLE_PAUSE"
        const val ACTION_SYNC_STATE = "com.eastasia.festivalwidget.OVERLAY_SYNC_STATE"
        const val ACTION_APP_FOREGROUND = "com.eastasia.festivalwidget.OVERLAY_APP_FOREGROUND"
        const val ACTION_APP_BACKGROUND = "com.eastasia.festivalwidget.OVERLAY_APP_BACKGROUND"
        const val ACTION_SHOW_FAB = "com.eastasia.festivalwidget.OVERLAY_SHOW_FAB"

        @Volatile
        var isRunning: Boolean = false
            private set

        fun start(context: Context) {
            val intent = Intent(context, OverlayService::class.java).apply {
                action = ACTION_START
            }
            ContextCompat.startForegroundService(context, intent)
        }

        fun stop(context: Context) {
            val intent = Intent(context, OverlayService::class.java).apply {
                action = ACTION_STOP
            }
            try {
                context.startService(intent)
            } catch (_: Exception) {
                context.stopService(Intent(context, OverlayService::class.java))
            }
        }

        fun notifyAppForeground(context: Context, inForeground: Boolean) {
            if (!isRunning) return
            val intent = Intent(context, OverlayService::class.java).apply {
                action = if (inForeground) ACTION_APP_FOREGROUND else ACTION_APP_BACKGROUND
            }
            try {
                context.startService(intent)
            } catch (_: Exception) {
            }
        }
    }

    private var windowManager: WindowManager? = null
    private var overlayContainer: FrameLayout? = null
    private var overlayWebView: WebView? = null
    private var overlayParams: WindowManager.LayoutParams? = null
    private var floatingController: FloatingControllerView? = null

    private var webReady = false
    private var appInForeground = false
    private var screenIsAwake = true
    private var screenReceiverRegistered = false
    private var stateReceiverRegistered = false
    private var batteryLow = false
    private var batteryOverride = false
    private lateinit var tilt: TiltSensor

    private val handler = Handler(Looper.getMainLooper())
    private var interactMode = false
    private var interactChip: TextView? = null
    private val interactTimeout = Runnable {
        if (interactMode) {
            exitInteractMode()
            Toast.makeText(this, text(R.string.toast_interact_timeout), Toast.LENGTH_SHORT).show()
        }
    }

    private val screenReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            when (intent?.action) {
                Intent.ACTION_SCREEN_OFF -> {
                    screenIsAwake = false
                    applyVisibilityAndPowerState()
                }

                Intent.ACTION_SCREEN_ON, Intent.ACTION_USER_PRESENT -> {
                    screenIsAwake = true
                    applyVisibilityAndPowerState()
                }

                Intent.ACTION_BATTERY_CHANGED -> onBatteryChanged(intent)

                // Dynamic registration only: keeps the home-screen widget exact while the service lives.
                Intent.ACTION_DATE_CHANGED -> FestivalAppWidget.updateAll(this@OverlayService)
            }
        }
    }

    private val stateSyncReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            if (intent?.getStringExtra("source") == "overlay") return
            createNotificationChannel() // channel names follow the pack language
            floatingController?.refreshState(displayState())
            if (!appInForeground && screenIsAwake) {
                pushCurrentStateToWeb()
            }
            updateNotification()
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
        appInForeground = MainActivity.isForeground
        val pm = getSystemService(POWER_SERVICE) as? PowerManager
        screenIsAwake = pm?.isInteractive ?: true
        tilt = TiltSensor(this) { x, y ->
            if (webReady) overlayWebView?.evaluateJavascript("window.FestivalApp && window.FestivalApp.setTilt($x, $y);", null)
        }
        createNotificationChannel()
        registerReceivers()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        startInForeground()

        if (intent?.action == ACTION_STOP) {
            exitInteractMode()
            stopSelf()
            return START_NOT_STICKY
        }

        if (!Settings.canDrawOverlays(this)) {
            stopSelf()
            return START_NOT_STICKY
        }

        isRunning = true

        when (intent?.action) {
            ACTION_APP_FOREGROUND -> {
                appInForeground = true
                applyVisibilityAndPowerState()
                updateNotification()
            }

            ACTION_APP_BACKGROUND -> {
                appInForeground = false
                ensureOverlayAttached()
                ensureFloatingControllerAttached()
                applyVisibilityAndPowerState()
                updateNotification()
            }

            ACTION_SHOW_FAB -> {
                WidgetPrefs.setFabHidden(this, false)
                ensureFloatingControllerAttached()
                applyVisibilityAndPowerState()
                updateNotification()
                Toast.makeText(this, text(R.string.toast_fab_restored), Toast.LENGTH_SHORT).show()
            }

            ACTION_NEXT_EFFECT -> {
                val cur = WidgetPrefs.load(this)
                val ids = PackRepo.current(this).effects.map { it.id }
                selectEffectFromOverlay(ids[(ids.indexOf(cur.effect) + 1) % ids.size])
            }

            ACTION_TOGGLE_PAUSE -> {
                togglePauseFromOverlay()
            }

            ACTION_SYNC_STATE -> {
                ensureOverlayAttached()
                ensureFloatingControllerAttached()
                applyVisibilityAndPowerState()
                updateNotification()
            }

            else -> {
                appInForeground = MainActivity.isForeground
                ensureOverlayAttached()
                ensureFloatingControllerAttached()
                applyVisibilityAndPowerState()
                updateNotification()
                WidgetPrefs.broadcastStateChanged(this, "overlay")
            }
        }

        return START_STICKY
    }

    private fun selectEffectFromOverlay(effectName: String) {
        val cur = WidgetPrefs.load(this)
        val updated = cur.copy(
            effect = effectName,
            paused = false,
            overlayActive = true
        )
        WidgetPrefs.save(this, updated)
        ensureOverlayAttached()
        ensureFloatingControllerAttached()
        floatingController?.refreshState(displayState())
        if (!appInForeground && screenIsAwake) {
            pushCurrentStateToWeb()
        }
        updateNotification()
        WidgetPrefs.broadcastStateChanged(this, "overlay")
    }

    private fun togglePauseFromOverlay() {
        val cur = WidgetPrefs.load(this)
        // While paused by low battery the same button means "play anyway"
        val updated = if (batteryPaused()) {
            batteryOverride = true
            cur.copy(paused = false, overlayActive = true)
        } else {
            cur.copy(paused = !cur.paused, overlayActive = true)
        }
        WidgetPrefs.save(this, updated)
        ensureOverlayAttached()
        ensureFloatingControllerAttached()
        floatingController?.refreshState(displayState())
        applyVisibilityAndPowerState()
        updateNotification()
        WidgetPrefs.broadcastStateChanged(this, "overlay")
    }

    /**
     * Interact mode: the effect window accepts touches, so it blocks the app underneath until it ends.
     * [exitInteractMode] is the single way back and is reached from: the ball, the hint chip, the idle timeout, and
     * [applyVisibilityAndPowerState] whenever the overlay stops being visible and playing (main app opened, pause,
     * screen off, low battery), plus stop, hide-ball and onDestroy.
     */
    private fun enterInteractMode() {
        if (interactMode) return
        if (displayState().paused) togglePauseFromOverlay() // a frozen effect could not react to touches
        ensureOverlayAttached()
        if (!canInteract() || !setOverlayTouchable(true)) return
        interactMode = true
        showInteractChip()
        floatingController?.setInteracting(true)
        pushInteractToWeb()
        restartInteractTimeout()
    }

    private fun exitInteractMode() {
        handler.removeCallbacks(interactTimeout)
        if (!interactMode) return
        interactMode = false
        interactChip?.visibility = View.GONE
        floatingController?.setInteracting(false)
        val restored = setOverlayTouchable(false)
        pushInteractToWeb() // after the window alpha changed, because it is part of the message
        if (!restored) {
            // Could not hand touches back: remove the effect rather than leave the phone blocked.
            overlayContainer?.visibility = View.GONE
            stopSelf()
        }
    }

    private fun canInteract(): Boolean =
        overlayContainer != null && floatingController != null && shouldRenderOverlay() &&
            !WidgetPrefs.isFabHidden(this) && !WidgetPrefs.load(this).paused

    private fun setOverlayTouchable(touchable: Boolean): Boolean {
        val container = overlayContainer ?: return !touchable
        val lp = overlayParams ?: return !touchable
        val flag = WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
        lp.flags = if (touchable) lp.flags and flag.inv() else lp.flags or flag
        // Android 12+ only passes touches through windows that are partly transparent; not needed while capturing.
        lp.alpha = if (touchable) 1.0f else resolveSafeOverlayAlpha()
        return try {
            windowManager?.updateViewLayout(container, lp)
            true
        } catch (_: Exception) {
            lp.flags = lp.flags or flag
            false
        }
    }

    private fun restartInteractTimeout() {
        handler.removeCallbacks(interactTimeout)
        handler.postDelayed(interactTimeout, INTERACT_IDLE_MS)
    }

    private fun pushInteractToWeb() {
        if (!webReady) return
        overlayWebView?.evaluateJavascript(
            "window.FestivalApp && window.FestivalApp.setInteract(${interactArgs()});",
            null
        )
    }

    /**
     * Mode, the window's own alpha, and where the running total goes (dp from the top). The page divides the opacity
     * setting by the window alpha, otherwise the two would multiply and look fainter than the slider says.
     */
    private fun interactArgs(): String {
        val density = resources.displayMetrics.density
        val chip = interactChip
        val top = if (interactMode && chip != null && chip.height > 0) {
            chip.bottom + 8 * density // the hint chip has the top spot while touches are captured
        } else {
            topInsetPx() + 10 * density
        }
        return "$interactMode, ${overlayParams?.alpha ?: 1.0f}, ${(top / density).toInt()}"
    }

    private fun topInsetPx(): Int {
        val fallback = (28 * resources.displayMetrics.density).toInt()
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return fallback
        return windowManager?.currentWindowMetrics?.windowInsets?.getInsetsIgnoringVisibility(
            WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout()
        )?.top ?: fallback
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        pushInteractToWeb() // rotation changes the top inset
    }

    private fun showInteractChip() {
        val container = overlayContainer ?: return
        val density = resources.displayMetrics.density
        fun dp(v: Int) = (v * density).toInt()
        val chip = interactChip ?: TextView(this).apply {
            setTextColor(Color.parseColor("#FFF4D4"))
            textSize = 13f
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
            setPadding(dp(16), dp(10), dp(16), dp(10))
            background = GradientDrawable().apply {
                cornerRadius = dp(20).toFloat()
                setColor(Color.parseColor("#F2360A0D"))
                setStroke(dp(2), Color.parseColor("#F3C969"))
            }
            setOnClickListener { exitInteractMode() }
            // its height depends on language and font size, and is only known after layout
            addOnLayoutChangeListener { _, _, _, _, _, _, _, _, _ -> if (interactMode) pushInteractToWeb() }
            interactChip = this
        }
        if (chip.parent == null) {
            container.addView(
                chip,
                FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.WRAP_CONTENT,
                    FrameLayout.LayoutParams.WRAP_CONTENT,
                    Gravity.TOP or Gravity.CENTER_HORIZONTAL
                ).apply { setMargins(dp(24), topInsetPx() + dp(10), dp(24), 0) }
            )
        }
        chip.text = text(R.string.interact_hint) // set every time: the pack language may have changed
        chip.visibility = View.VISIBLE
    }

    private fun openMainActivityFromOverlay() {
        exitInteractMode()
        val intent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        startActivity(intent)
    }

    private fun hideFabFromOverlay() {
        exitInteractMode()
        WidgetPrefs.setFabHidden(this, true)
        floatingController?.setVisible(false)
        updateNotification()
        Toast.makeText(this, text(R.string.toast_fab_hidden), Toast.LENGTH_SHORT).show()
    }

    private fun startInForeground() {
        val notification = buildNotification()
        val fgsType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
        } else {
            0
        }
        ServiceCompat.startForeground(this, NOTIFICATION_ID, notification, fgsType)
    }

    private fun ensureOverlayAttached() {
        if (overlayContainer != null) return

        val container = object : FrameLayout(this) {
            // Sees every touch before the web view or the chip does.
            override fun dispatchTouchEvent(ev: MotionEvent): Boolean {
                if (interactMode) restartInteractTimeout()
                return super.dispatchTouchEvent(ev)
            }
        }.apply {
            setBackgroundColor(Color.TRANSPARENT)
            isClickable = false
            isFocusable = false
            visibility = if (shouldRenderOverlay()) View.VISIBLE else View.GONE
        }

        val webView = WebViewHelper.createConfiguredWebView(this) {
            webReady = true
            applyVisibilityAndPowerState()
        }.apply {
            addJavascriptInterface(
                HostBridge(this@OverlayService, "overlay", tilt, { null }) {
                    floatingController?.refreshState(displayState())
                    if (isRunning) updateNotification()
                },
                "AndroidHost"
            )
            isClickable = false
            isFocusable = false
            isFocusableInTouchMode = false
        }

        container.addView(
            webView,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )

        val flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
            WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
            WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS

        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            flags,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            alpha = resolveSafeOverlayAlpha()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
        }

        try {
            windowManager?.addView(container, params)
            overlayContainer = container
            overlayWebView = webView
            overlayParams = params
            webReady = false
            webView.loadUrl("${WebViewHelper.BASE_ASSET_URL}?mode=overlay")
        } catch (_: Exception) {
            WebViewHelper.destroySafely(webView)
            stopSelf()
        }
    }

    private fun ensureFloatingControllerAttached() {
        if (floatingController != null) return
        val wm = windowManager ?: return
        val controller = FloatingControllerView(
            context = this,
            windowManager = wm,
            onSelectEffect = { eff -> selectEffectFromOverlay(eff) },
            onTogglePause = { togglePauseFromOverlay() },
            onEnterInteract = { enterInteractMode() },
            onExitInteract = { exitInteractMode() },
            onOpenMainApp = { openMainActivityFromOverlay() },
            onHideFab = { hideFabFromOverlay() },
            onStopOverlay = { stopSelf() }
        )
        controller.attach()
        controller.refreshState(displayState())
        floatingController = controller
    }

    private fun shouldRenderOverlay(): Boolean {
        return isRunning && !appInForeground && screenIsAwake && !batteryPaused()
    }

    private fun batteryPaused(): Boolean = batteryLow && !batteryOverride

    /** State as shown on the floating ball and panel, where a low-battery pause also counts as paused. */
    private fun displayState(): WidgetState {
        val st = WidgetPrefs.load(this)
        return st.copy(paused = st.paused || batteryPaused(), overlayActive = true)
    }

    private fun text(resId: Int, vararg args: Any): String = PackRepo.localized(this).getString(resId, *args)

    /** Pause at 15 % on battery, resume at 20 % or when charging; the gap avoids flapping. */
    private fun onBatteryChanged(intent: Intent) {
        val level = intent.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)
        val scale = intent.getIntExtra(BatteryManager.EXTRA_SCALE, -1)
        if (level < 0 || scale <= 0) return
        val pct = level * 100 / scale
        val charging = intent.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0
        val low = when {
            charging || pct >= BATTERY_RESUME_PCT -> false
            pct <= BATTERY_PAUSE_PCT -> true
            else -> batteryLow
        }
        if (low == batteryLow) return
        batteryLow = low
        batteryOverride = false
        if (!isRunning) return
        if (low && !appInForeground && screenIsAwake) {
            Toast.makeText(this, text(R.string.toast_battery), Toast.LENGTH_LONG).show()
        }
        applyVisibilityAndPowerState()
        updateNotification()
    }

    /**
     * Strict Foreground/Background mutual exclusion & Screen-Off power saving:
     * - When MainActivity is in foreground, OverlayService hides both the overlay WebView and FAB
     *   so the screen NEVER renders dual overlapping clocks/trees/frost.
     * - When user leaves MainActivity (Home / other apps) and screen is awake, both resume cleanly.
     */
    private fun applyVisibilityAndPowerState() {
        if (interactMode && !canInteract()) exitInteractMode()
        val visible = shouldRenderOverlay()
        tilt.setHostActive(visible)
        val container = overlayContainer
        val wv = overlayWebView

        if (container != null) {
            container.post {
                container.visibility = if (visible) View.VISIBLE else View.GONE
            }
        }

        if (wv != null) {
            wv.post {
                if (visible) {
                    wv.onResume()
                    if (webReady) {
                        val stateJson = WidgetPrefs.load(this).copy(overlayActive = true)
                            .toJson(PackRepo.systemLocale().toLanguageTag())
                        val quoted = JSONObject.quote(stateJson)
                        wv.evaluateJavascript(
                            "window.FestivalApp && (window.FestivalApp.setScreenAwake(true), window.FestivalApp.applyHostState($quoted), window.FestivalApp.setInteract(${interactArgs()}));",
                            null
                        )
                    }
                } else {
                    if (webReady) {
                        wv.evaluateJavascript(
                            "window.FestivalApp && window.FestivalApp.setScreenAwake(false);",
                            null
                        )
                    }
                    wv.onPause()
                }
            }
        }

        // The ball stays reachable during a low-battery pause so the user can override it.
        val showFab = isRunning && !appInForeground && screenIsAwake && !WidgetPrefs.isFabHidden(this)
        floatingController?.setVisible(showFab)
        floatingController?.refreshState(displayState())
    }

    private fun resolveSafeOverlayAlpha(): Float {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val im = getSystemService(INPUT_SERVICE) as? InputManager
            val maxAllowed = im?.maximumObscuringOpacityForTouch ?: 0.8f
            return maxAllowed.coerceIn(0.6f, 0.8f)
        }
        return 1.0f
    }

    private fun pushCurrentStateToWeb() {
        val wv = overlayWebView ?: return
        if (!webReady) return
        val stateJson = WidgetPrefs.load(this).copy(overlayActive = true)
            .toJson(PackRepo.systemLocale().toLanguageTag())
        val quoted = JSONObject.quote(stateJson)
        wv.post {
            wv.evaluateJavascript(
                "window.FestivalApp && window.FestivalApp.applyHostState($quoted);",
                null
            )
        }
    }

    private fun registerReceivers() {
        if (!screenReceiverRegistered) {
            val screenFilter = IntentFilter().apply {
                addAction(Intent.ACTION_SCREEN_OFF)
                addAction(Intent.ACTION_SCREEN_ON)
                addAction(Intent.ACTION_USER_PRESENT)
                addAction(Intent.ACTION_BATTERY_CHANGED)
                addAction(Intent.ACTION_DATE_CHANGED)
            }
            ContextCompat.registerReceiver(
                this,
                screenReceiver,
                screenFilter,
                ContextCompat.RECEIVER_NOT_EXPORTED
            )
            screenReceiverRegistered = true
        }
        if (!stateReceiverRegistered) {
            val stateFilter = IntentFilter(WidgetPrefs.ACTION_STATE_CHANGED)
            ContextCompat.registerReceiver(
                this,
                stateSyncReceiver,
                stateFilter,
                ContextCompat.RECEIVER_NOT_EXPORTED
            )
            stateReceiverRegistered = true
        }
    }

    private fun unregisterReceivers() {
        if (screenReceiverRegistered) {
            try {
                unregisterReceiver(screenReceiver)
            } catch (_: Exception) {
            }
            screenReceiverRegistered = false
        }
        if (stateReceiverRegistered) {
            try {
                unregisterReceiver(stateSyncReceiver)
            } catch (_: Exception) {
            }
            stateReceiverRegistered = false
        }
    }

    private fun createNotificationChannel() {
        val channel = NotificationChannel(
            CHANNEL_ID,
            text(R.string.notif_channel_name),
            NotificationManager.IMPORTANCE_LOW
        ).apply {
            description = text(R.string.notif_channel_desc)
            setShowBadge(false)
            enableLights(false)
            enableVibration(false)
        }
        val nm = getSystemService(NOTIFICATION_SERVICE) as NotificationManager
        nm.createNotificationChannel(channel)
    }

    private fun buildNotification(): Notification {
        val state = displayState()
        val effectLabel = PackRepo.current(this).effects.first { it.id == state.effect }.name
        val fabHidden = WidgetPrefs.isFabHidden(this)
        val statusLabel = text(
            when {
                batteryPaused() -> R.string.status_battery
                state.paused -> R.string.status_paused
                appInForeground -> R.string.status_in_app
                else -> R.string.status_running
            }
        )

        val openSettingsIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        val openSettingsPi = PendingIntent.getActivity(
            this,
            100,
            openSettingsIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val firstActionTitle = text(if (fabHidden) R.string.action_show_fab else R.string.action_next)
        val firstActionPi = if (fabHidden) {
            serviceActionPendingIntent(104, ACTION_SHOW_FAB)
        } else {
            serviceActionPendingIntent(101, ACTION_NEXT_EFFECT)
        }
        val pausePi = serviceActionPendingIntent(102, ACTION_TOGGLE_PAUSE)
        val stopPi = serviceActionPendingIntent(103, ACTION_STOP)

        val contentText = text(
            when {
                appInForeground -> R.string.notif_text_app
                fabHidden -> R.string.notif_text_fab_hidden
                else -> R.string.notif_text
            },
            effectLabel
        )

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(text(R.string.notif_title, statusLabel))
            .setContentText(contentText)
            .setContentIntent(openSettingsPi)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .addAction(0, firstActionTitle, firstActionPi)
            .addAction(0, text(if (state.paused) R.string.action_resume else R.string.action_pause), pausePi)
            .addAction(0, text(R.string.action_stop), stopPi)
            .build()
    }

    private fun serviceActionPendingIntent(reqCode: Int, actionName: String): PendingIntent {
        val intent = Intent(this, OverlayService::class.java).apply {
            action = actionName
        }
        return PendingIntent.getService(
            this,
            reqCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    private fun updateNotification() {
        val nm = getSystemService(NOTIFICATION_SERVICE) as NotificationManager
        nm.notify(NOTIFICATION_ID, buildNotification())
    }

    override fun onDestroy() {
        exitInteractMode()
        unregisterReceivers()
        tilt.setHostActive(false)

        floatingController?.destroy()
        floatingController = null

        val container = overlayContainer
        val webView = overlayWebView
        overlayContainer = null
        overlayWebView = null
        overlayParams = null
        interactChip = null
        webReady = false

        WebViewHelper.destroySafely(webView)
        if (container != null) {
            try {
                windowManager?.removeViewImmediate(container)
            } catch (_: Exception) {
                try {
                    windowManager?.removeView(container)
                } catch (_: Exception) {
                }
            }
        }

        isRunning = false
        WidgetPrefs.broadcastStateChanged(this, "overlay")
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        super.onDestroy()
    }
}
