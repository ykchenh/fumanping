package com.eastasia.festivalwidget

import android.content.Context
import android.content.res.Configuration
import android.content.res.Resources
import androidx.annotation.DrawableRes
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale

data class EffectInfo(val id: String, val name: String, val shortName: String)

data class FestivalRule(
    val id: String,
    val name: String,
    val type: String, // solar | lunar | lunarEve
    val month: Int,
    val day: Int
)

data class Pack(
    val id: String,
    val calendar: String,
    val primary: String,
    val effects: List<EffectInfo>,
    val festivals: List<FestivalRule>,
    val blessings: List<String>,
    val weekdays: List<String>,
    val lunar: JSONObject,
    val lunarPrefix: String
)

/** Reads the same assets/web/packs/<id>/pack.json files as the web layer, so names and rules never diverge. */
object PackRepo {
    const val AUTO = "auto"
    val IDS = listOf("zh-CN", "zh-TW", "ja", "ko")

    /** Hidden until the user enables them; same list as EXTRA in packs.js. */
    val EXTRA_IDS = setOf("ja", "ko")

    private val cache = HashMap<String, Pack>()

    /** Device language, independent of any locale override applied to our own contexts. */
    fun systemLocale(): Locale = Resources.getSystem().configuration.locales[0]

    /** While the extra packs are hidden, anything pointing at one means zh-CN. */
    fun resolveId(setting: String, locale: Locale, extraPacks: Boolean): String {
        val id = wantedId(setting, locale)
        return if (id in EXTRA_IDS && !extraPacks) "zh-CN" else id
    }

    private fun wantedId(setting: String, locale: Locale): String = when {
        setting in IDS -> setting
        locale.language == "zh" ->
            if (locale.script == "Hant" || (locale.script.isEmpty() && locale.country in setOf("TW", "HK", "MO"))) "zh-TW"
            else "zh-CN"
        locale.language == "ja" -> "ja"
        locale.language == "ko" -> "ko"
        else -> "zh-CN"
    }

    fun currentId(context: Context): String =
        resolveId(WidgetPrefs.packSetting(context), systemLocale(), WidgetPrefs.extraPacks(context))

    fun current(context: Context): Pack = get(context, currentId(context))

    @Synchronized
    fun get(context: Context, id: String): Pack = cache.getOrPut(id) {
        val text = context.applicationContext.assets.open("web/packs/$id/pack.json")
            .bufferedReader().use { it.readText() }
        parse(JSONObject(text))
    }

    /** Context whose string resources follow the selected pack instead of the device language. */
    fun localized(context: Context): Context {
        val config = Configuration(context.resources.configuration)
        config.setLocale(Locale.forLanguageTag(currentId(context)))
        return context.createConfigurationContext(config)
    }

    @DrawableRes
    fun iconFor(effect: String): Int = when (effect) {
        "lantern" -> R.drawable.ic_fx_lantern
        "envelope" -> R.drawable.ic_fx_envelope
        "fu" -> R.drawable.ic_fx_fu
        "snow" -> R.drawable.ic_fx_snow
        "firecracker" -> R.drawable.ic_fx_firecracker
        "hinode" -> R.drawable.ic_fx_hinode
        "kadomatsu" -> R.drawable.ic_fx_kadomatsu
        "bokjumeoni" -> R.drawable.ic_fx_bokjumeoni
        "saekdong" -> R.drawable.ic_fx_saekdong
        else -> R.drawable.ic_fx_fireworks
    }

    private fun parse(o: JSONObject) = Pack(
        id = o.getString("id"),
        calendar = o.getString("calendar"),
        primary = o.getString("primary"),
        effects = o.getJSONArray("effects").objects().map {
            EffectInfo(it.getString("id"), it.getString("name"), it.getString("short"))
        },
        festivals = o.getJSONArray("festivals").objects().map {
            FestivalRule(it.getString("id"), it.getString("name"), it.getString("type"), it.optInt("month"), it.optInt("day"))
        },
        blessings = o.getJSONArray("blessings").strings(),
        weekdays = o.getJSONArray("weekdays").strings(),
        lunar = o.getJSONObject("lunar"),
        lunarPrefix = o.getJSONObject("ui").getString("lunarPrefix")
    )

    private fun JSONArray.objects(): List<JSONObject> = (0 until length()).map { getJSONObject(it) }
    private fun JSONArray.strings(): List<String> = (0 until length()).map { getString(it) }
}
