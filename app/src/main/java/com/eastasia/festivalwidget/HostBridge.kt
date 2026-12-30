package com.eastasia.festivalwidget

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.webkit.JavascriptInterface

/** JS bridge shared by the activity and the overlay. Methods run on a WebView worker thread. */
open class HostBridge(
    context: Context,
    private val source: String,
    private val tilt: TiltSensor,
    private val insets: () -> Pair<Int, Int>?,
    private val onSynced: () -> Unit = {}
) {
    private val app: Context = context.applicationContext
    protected val main = Handler(Looper.getMainLooper())

    @JavascriptInterface
    fun getInitialState(): String {
        val safe = insets()
        return WidgetPrefs.load(app).toJson(PackRepo.systemLocale().toLanguageTag(), safe?.first, safe?.second)
    }

    @JavascriptInterface
    fun syncFromWeb(json: String) {
        val packBefore = PackRepo.currentId(app)
        WidgetPrefs.saveFromJson(app, json)
        WidgetPrefs.broadcastStateChanged(app, source)
        if (PackRepo.currentId(app) != packBefore) FestivalAppWidget.updateAll(app)
        main.post { onSynced() }
    }

    @JavascriptInterface
    fun haptic(kind: String) = Haptics.play(app, kind)

    @JavascriptInterface
    fun setTiltEnabled(enabled: Boolean) {
        main.post { tilt.setWanted(enabled) }
    }
}
