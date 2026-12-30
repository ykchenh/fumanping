package com.eastasia.festivalwidget

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.SystemClock
import android.view.View
import android.widget.RemoteViews
import java.time.LocalDate
import java.time.ZoneId

/** Home-screen widget: date, lunar date, countdown and daily blessing. Tapping opens the fullscreen effects. */
class FestivalAppWidget : AppWidgetProvider() {

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        when (intent.action) {
            ACTION_DAILY,
            Intent.ACTION_TIME_CHANGED,
            Intent.ACTION_TIMEZONE_CHANGED,
            Intent.ACTION_LOCALE_CHANGED,
            Intent.ACTION_MY_PACKAGE_REPLACED -> updateAll(context)
        }
    }

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        ids.forEach { manager.updateAppWidget(it, build(context)) }
        scheduleNextDay(context)
    }

    override fun onDisabled(context: Context) {
        (context.getSystemService(Context.ALARM_SERVICE) as AlarmManager).cancel(dailyIntent(context))
    }

    companion object {
        private const val ACTION_DAILY = "com.eastasia.festivalwidget.WIDGET_DAILY"

        fun updateAll(context: Context) {
            val manager = AppWidgetManager.getInstance(context) ?: return
            val ids = manager.getAppWidgetIds(ComponentName(context, FestivalAppWidget::class.java))
            if (ids.isEmpty()) return
            val views = build(context)
            ids.forEach { manager.updateAppWidget(it, views) }
            scheduleNextDay(context)
        }

        private fun build(context: Context): RemoteViews {
            val pack = PackRepo.current(context)
            val text = PackRepo.localized(context)
            val today = LocalDate.now()
            val c = FestivalCalendar.countdown(pack, today)
            val weekday = pack.weekdays[today.dayOfWeek.value % 7]
            val views = RemoteViews(context.packageName, R.layout.widget_festival)

            views.setTextViewText(
                R.id.widget_date,
                text.getString(R.string.widget_date, today.monthValue, today.dayOfMonth, weekday)
            )
            views.setTextViewText(
                R.id.widget_lunar,
                "${pack.lunarPrefix} ${FestivalCalendar.lunarText(pack, today, true)}"
            )
            views.setTextViewText(R.id.widget_brand, text.getString(R.string.app_name))
            views.setTextViewText(R.id.widget_blessing, FestivalCalendar.blessing(pack, today))

            if (c.newYear) {
                // The launcher ticks this Chronometer itself, so Dec 31 needs no per-second updates from us.
                val midnight = today.plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli()
                val base = SystemClock.elapsedRealtime() + (midnight - System.currentTimeMillis())
                views.setTextViewText(R.id.widget_label, text.getString(R.string.widget_to_new_year, c.year))
                views.setChronometer(R.id.widget_clock, base, null, true)
                views.setChronometerCountDown(R.id.widget_clock, true)
            } else {
                views.setTextViewText(
                    R.id.widget_label,
                    text.getString(if (c.days == 0) R.string.widget_today else R.string.widget_to_festival, c.name)
                )
                views.setTextViewText(
                    R.id.widget_days,
                    if (c.days == 0) c.name else text.getString(R.string.widget_days, c.days)
                )
                views.setChronometer(R.id.widget_clock, 0L, null, false)
            }
            views.setViewVisibility(R.id.widget_clock, if (c.newYear) View.VISIBLE else View.GONE)
            views.setViewVisibility(R.id.widget_days, if (c.newYear) View.GONE else View.VISIBLE)

            val open = Intent(context, MainActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            views.setOnClickPendingIntent(
                R.id.widget_root,
                PendingIntent.getActivity(
                    context, 200, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
            )
            return views
        }

        private fun dailyIntent(context: Context): PendingIntent = PendingIntent.getBroadcast(
            context,
            201,
            Intent(context, FestivalAppWidget::class.java).setAction(ACTION_DAILY),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        /** Inexact on purpose: exact alarms need a special permission. updatePeriodMillis is the fallback. */
        private fun scheduleNextDay(context: Context) {
            val next = LocalDate.now().plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli() + 1000
            (context.getSystemService(Context.ALARM_SERVICE) as AlarmManager)
                .setAndAllowWhileIdle(AlarmManager.RTC, next, dailyIntent(context))
        }
    }
}
