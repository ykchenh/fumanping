package com.eastasia.festivalwidget

import java.time.LocalDate

/** What the home-screen widget counts down to. */
data class Countdown(val newYear: Boolean, val name: String, val days: Int, val year: Int)

/** Kotlin counterpart of assets/web/core/festival.js for native surfaces (home-screen widget). */
object FestivalCalendar {
    private const val CN_DIGITS = "一二三四五六七八九十"

    private fun dateOf(rule: FestivalRule, year: Int, cal: String): Long? = when (rule.type) {
        "solar" -> LocalDate.of(year, rule.month, rule.day).toEpochDay()
        "lunarEve" -> LunarCalendar.lunarEve(year, cal)
        else -> LunarCalendar.toEpochDay(year, rule.month, rule.day, cal)
    }

    /** Dec 31 counts down to New Year; every other day counts down to the pack's main festival. */
    fun countdown(pack: Pack, today: LocalDate): Countdown {
        if (today.monthValue == 12 && today.dayOfMonth == 31) return Countdown(true, "", 1, today.year + 1)
        val rule = pack.festivals.first { it.id == pack.primary }
        val now = today.toEpochDay()
        val next = (today.year - 1..today.year + 2).mapNotNull { dateOf(rule, it, pack.calendar) }.first { it >= now }
        return Countdown(false, rule.name, (next - now).toInt(), LocalDate.ofEpochDay(next).year)
    }

    fun lunarText(pack: Pack, today: LocalDate, withYear: Boolean): String {
        val l = LunarCalendar.fromEpochDay(today.toEpochDay(), pack.calendar) ?: return ""
        val t = pack.lunar
        val day = if (t.getString("days") == "cn") cnDay(l.day) else t.getString("dayFmt").replace("{d}", l.day.toString())
        val month = (if (l.leap) t.getString("leap") else "") + t.getJSONArray("months").getString(l.month - 1)
        val text = month + (if (pack.id == "ko") " " else "") + day
        if (!withYear) return text
        // Japan has counted zodiac years from January 1 since 1873
        val year = if (t.optBoolean("zodiacSolar")) today.year else l.year
        val ganzhi = "${t.getString("stems")[(year - 4) % 10]}${t.getString("branches")[(year - 4) % 12]}"
        return t.getString("yearFmt").replace("{ganzhi}", ganzhi)
            .replace("{zodiac}", t.getJSONArray("zodiac").getString((year - 4) % 12)) + " " + text
    }

    fun blessing(pack: Pack, today: LocalDate): String =
        pack.blessings[Math.floorMod(today.toEpochDay() * 7, pack.blessings.size.toLong()).toInt()]

    private fun cnDay(d: Int): String = when (d) {
        10 -> "初十"
        20 -> "二十"
        30 -> "三十"
        else -> "${"初十廿"[d / 10]}${CN_DIGITS[d % 10 - 1]}"
    }
}
