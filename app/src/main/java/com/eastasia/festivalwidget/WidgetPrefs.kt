package com.eastasia.festivalwidget

import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import org.json.JSONObject

data class WidgetState(
    val effect: String = "",
    val paused: Boolean = false,
    val opacity: Float = WidgetPrefs.DEFAULT_OPACITY,
    /** True once the user has moved the slider; until then [opacity] follows the app default. */
    val opacitySet: Boolean = false,
    val intensity: String = "normal",
    val fireworksBackdrop: String = "soft",
    val overlayActive: Boolean = false,
    val pack: String = PackRepo.AUTO,
    val autoRecommend: Boolean = true,
    val recommendKey: String = "",
    val haptics: Boolean = true,
    val tilt: Boolean = true,
    val shareEdition: String = "newyear",
    /** Background music, remembered separately for the fullscreen app and the overlay. */
    val musicApp: Boolean = true,
    val musicOverlay: Boolean = true,
    /** Shows the Japan and Korea packs. */
    val extraPacks: Boolean = false
) {
    fun toJson(systemLocale: String, safeTopPx: Int? = null, safeBottomPx: Int? = null): String {
        val obj = JSONObject()
        obj.put("effect", effect)
        obj.put("paused", paused)
        obj.put("opacity", opacity.toDouble())
        obj.put("opacitySet", opacitySet)
        obj.put("intensity", intensity)
        obj.put("fireworksBackdrop", fireworksBackdrop)
        obj.put("overlayActive", overlayActive)
        obj.put("pack", pack)
        obj.put("autoRecommend", autoRecommend)
        obj.put("recommendKey", recommendKey)
        obj.put("haptics", haptics)
        obj.put("tilt", tilt)
        obj.put("shareEdition", shareEdition)
        obj.put("musicApp", musicApp)
        obj.put("musicOverlay", musicOverlay)
        obj.put("extraPacks", extraPacks)
        obj.put("systemLocale", systemLocale)
        if (safeTopPx != null) obj.put("safeTopPx", safeTopPx)
        if (safeBottomPx != null) obj.put("safeBottomPx", safeBottomPx)
        return obj.toString()
    }
}

object WidgetPrefs {
    private const val PREF_NAME = "festival_prefs"
    private const val KEY_EFFECT = "effect"
    private const val KEY_PAUSED = "paused"
    private const val KEY_OPACITY = "opacity"
    private const val KEY_OPACITY_SET = "opacity_set"
    private const val KEY_INTENSITY = "intensity"
    private const val KEY_BACKDROP = "fireworks_backdrop"
    private const val KEY_PACK = "pack"
    private const val KEY_AUTO_RECOMMEND = "auto_recommend"
    private const val KEY_RECOMMEND_KEY = "recommend_key"
    private const val KEY_HAPTICS = "haptics"
    private const val KEY_TILT = "tilt"
    private const val KEY_SHARE_EDITION = "share_edition"
    private const val KEY_MUSIC_APP = "music_app"
    private const val KEY_MUSIC_OVERLAY = "music_overlay"
    private const val KEY_EXTRA_PACKS = "extra_packs"
    private const val KEY_FAB_SIDE_RIGHT = "fab_side_right"
    private const val KEY_FAB_Y_RATIO = "fab_y_ratio"
    private const val KEY_FAB_HIDDEN = "fab_hidden"
    private const val KEY_DEFAULTS_VERSION = "defaults_version"

    /** What the user sees on screen, in the app and on the overlay alike. */
    const val DEFAULT_OPACITY = 0.8f

    /** Raise this, and extend [migrate], to change a default once more for people who already have the app. */
    private const val DEFAULTS_VERSION = 1

    const val ACTION_STATE_CHANGED = "com.eastasia.festivalwidget.ACTION_STATE_CHANGED"

    private val INTENSITIES = setOf("soft", "normal", "vivid")
    private val BACKDROPS = setOf("none", "soft", "classic")
    private val EDITIONS = setOf("newyear", "spring")

    /** The only way to the stored settings, so nothing can read them before [migrate] has run. */
    private fun prefs(context: Context): SharedPreferences =
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE).also { migrate(it) }

    /**
     * Runs once per install, on the first read after an update; the version is stored in the same edit as the values.
     * - Opacity goes to the default whatever was saved, because older versions showed it fainter than the slider said.
     * - Overlay music: older versions stored its old default "off" with every save, so that value is no proof of a
     *   choice. It is dropped and the new default applies.
     * From then on both hold what the user sets. Synchronized: the web page asks for the state on its own thread.
     */
    @Synchronized
    private fun migrate(sp: SharedPreferences) {
        if (sp.getInt(KEY_DEFAULTS_VERSION, 0) >= DEFAULTS_VERSION) return
        sp.edit()
            .putFloat(KEY_OPACITY, DEFAULT_OPACITY)
            .putBoolean(KEY_OPACITY_SET, false)
            .remove(KEY_MUSIC_OVERLAY)
            .putInt(KEY_DEFAULTS_VERSION, DEFAULTS_VERSION)
            .apply()
    }

    /** Pack setting only ("auto" or a pack id); used while resolving the pack itself. */
    fun packSetting(context: Context): String =
        prefs(context).getString(KEY_PACK, PackRepo.AUTO) ?: PackRepo.AUTO

    /**
     * Japan and Korea are hidden until enabled. Earlier versions had no such switch but always stored the pack setting, so
     * someone already using one of them, chosen or through "follow system", keeps it.
     */
    fun extraPacks(context: Context): Boolean {
        val sp = prefs(context)
        if (sp.contains(KEY_EXTRA_PACKS)) return sp.getBoolean(KEY_EXTRA_PACKS, false)
        return sp.contains(KEY_PACK) &&
            PackRepo.resolveId(packSetting(context), PackRepo.systemLocale(), true) in PackRepo.EXTRA_IDS
    }

    fun load(context: Context): WidgetState {
        val sp = prefs(context)
        val packSetting = packSetting(context)
        val effects = PackRepo.current(context).effects
        val saved = sp.getString(KEY_EFFECT, "") ?: ""
        val edition = sp.getString(KEY_SHARE_EDITION, "newyear") ?: "newyear"
        val intensity = sp.getString(KEY_INTENSITY, "normal") ?: "normal"
        val backdrop = sp.getString(KEY_BACKDROP, "soft") ?: "soft"
        val opacitySet = sp.getBoolean(KEY_OPACITY_SET, false)
        return WidgetState(
            effect = if (effects.any { it.id == saved }) saved else effects.first().id,
            paused = sp.getBoolean(KEY_PAUSED, false),
            opacity = if (opacitySet) sp.getFloat(KEY_OPACITY, DEFAULT_OPACITY).coerceIn(0.25f, 1.0f) else DEFAULT_OPACITY,
            opacitySet = opacitySet,
            intensity = if (intensity in INTENSITIES) intensity else "normal",
            fireworksBackdrop = if (backdrop in BACKDROPS) backdrop else "soft",
            overlayActive = OverlayService.isRunning,
            pack = packSetting,
            autoRecommend = sp.getBoolean(KEY_AUTO_RECOMMEND, true),
            recommendKey = sp.getString(KEY_RECOMMEND_KEY, "") ?: "",
            haptics = sp.getBoolean(KEY_HAPTICS, true),
            tilt = sp.getBoolean(KEY_TILT, true),
            shareEdition = if (edition in EDITIONS) edition else "newyear",
            musicApp = sp.getBoolean(KEY_MUSIC_APP, true),
            musicOverlay = sp.getBoolean(KEY_MUSIC_OVERLAY, true),
            extraPacks = extraPacks(context)
        )
    }

    fun saveFromJson(context: Context, jsonStr: String) {
        val cur = load(context)
        val updated = try {
            val obj = JSONObject(jsonStr)
            val packSetting = obj.optString("pack", cur.pack)
            val intensity = obj.optString("intensity", cur.intensity)
            val backdrop = obj.optString("fireworksBackdrop", cur.fireworksBackdrop)
            val edition = obj.optString("shareEdition", cur.shareEdition)
            cur.copy(
                // validated against the pack in load(), because the pack may change in this same call
                effect = obj.optString("effect", cur.effect),
                paused = obj.optBoolean("paused", cur.paused),
                opacity = obj.optDouble("opacity", cur.opacity.toDouble()).toFloat().coerceIn(0.25f, 1.0f),
                opacitySet = obj.optBoolean("opacitySet", cur.opacitySet),
                intensity = if (intensity in INTENSITIES) intensity else cur.intensity,
                fireworksBackdrop = if (backdrop in BACKDROPS) backdrop else cur.fireworksBackdrop,
                pack = if (packSetting == PackRepo.AUTO || packSetting in PackRepo.IDS) packSetting else cur.pack,
                autoRecommend = obj.optBoolean("autoRecommend", cur.autoRecommend),
                recommendKey = obj.optString("recommendKey", cur.recommendKey),
                haptics = obj.optBoolean("haptics", cur.haptics),
                tilt = obj.optBoolean("tilt", cur.tilt),
                shareEdition = if (edition in EDITIONS) edition else cur.shareEdition,
                musicApp = obj.optBoolean("musicApp", cur.musicApp),
                musicOverlay = obj.optBoolean("musicOverlay", cur.musicOverlay),
                extraPacks = obj.optBoolean("extraPacks", cur.extraPacks)
            )
        } catch (_: Exception) {
            cur
        }
        save(context, updated)
    }

    fun save(context: Context, state: WidgetState) {
        prefs(context).edit()
            .putString(KEY_EFFECT, state.effect)
            .putBoolean(KEY_PAUSED, state.paused)
            .putFloat(KEY_OPACITY, state.opacity.coerceIn(0.25f, 1.0f))
            .putBoolean(KEY_OPACITY_SET, state.opacitySet)
            .putString(KEY_INTENSITY, state.intensity)
            .putString(KEY_BACKDROP, state.fireworksBackdrop)
            .putString(KEY_PACK, state.pack)
            .putBoolean(KEY_AUTO_RECOMMEND, state.autoRecommend)
            .putString(KEY_RECOMMEND_KEY, state.recommendKey)
            .putBoolean(KEY_HAPTICS, state.haptics)
            .putBoolean(KEY_TILT, state.tilt)
            .putString(KEY_SHARE_EDITION, state.shareEdition)
            .putBoolean(KEY_MUSIC_APP, state.musicApp)
            .putBoolean(KEY_MUSIC_OVERLAY, state.musicOverlay)
            .putBoolean(KEY_EXTRA_PACKS, state.extraPacks)
            .apply()
    }

    fun loadFabPosition(context: Context): Pair<Boolean, Float> {
        val sp = prefs(context)
        return Pair(
            sp.getBoolean(KEY_FAB_SIDE_RIGHT, true),
            sp.getFloat(KEY_FAB_Y_RATIO, 0.38f).coerceIn(0.12f, 0.82f)
        )
    }

    fun saveFabPosition(context: Context, sideRight: Boolean, yRatio: Float) {
        prefs(context).edit()
            .putBoolean(KEY_FAB_SIDE_RIGHT, sideRight)
            .putFloat(KEY_FAB_Y_RATIO, yRatio.coerceIn(0.12f, 0.82f))
            .apply()
    }

    fun isFabHidden(context: Context): Boolean = prefs(context).getBoolean(KEY_FAB_HIDDEN, false)

    fun setFabHidden(context: Context, hidden: Boolean) {
        prefs(context).edit().putBoolean(KEY_FAB_HIDDEN, hidden).apply()
    }

    fun broadcastStateChanged(context: Context, source: String) {
        context.sendBroadcast(
            Intent(ACTION_STATE_CHANGED).setPackage(context.packageName).putExtra("source", source)
        )
    }
}
