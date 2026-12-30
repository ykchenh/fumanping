package com.eastasia.festivalwidget

import android.content.Context
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager

/** Short, named vibration patterns requested by the web layer. */
object Haptics {
    fun play(context: Context, kind: String) {
        val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            (context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager)?.defaultVibrator
        } else {
            @Suppress("DEPRECATION")
            context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
        } ?: return
        if (!vibrator.hasVibrator()) return
        val effect = when (kind) {
            "tick" -> VibrationEffect.createOneShot(10, 70)
            "pop" -> VibrationEffect.createOneShot(14, 180)
            "burst" -> VibrationEffect.createOneShot(28, 150)
            "open" -> VibrationEffect.createWaveform(longArrayOf(0, 16, 40, 30), intArrayOf(0, 110, 0, 220), -1)
            "success" -> VibrationEffect.createWaveform(longArrayOf(0, 20, 60, 20, 60, 60), intArrayOf(0, 120, 0, 160, 0, 230), -1)
            "midnight" -> VibrationEffect.createWaveform(
                longArrayOf(0, 60, 90, 60, 90, 60, 240, 180, 160, 260),
                intArrayOf(0, 160, 0, 200, 0, 230, 0, 255, 0, 255),
                -1
            )
            else -> return
        }
        try {
            vibrator.vibrate(effect)
        } catch (_: Exception) {
        }
    }
}
