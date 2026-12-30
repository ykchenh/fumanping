package com.eastasia.festivalwidget

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.hardware.display.DisplayManager
import android.os.SystemClock
import android.view.Display
import android.view.Surface
import kotlin.math.abs

/**
 * Reports gravity in screen space: x > 0 pulls to the right edge, y > 0 pulls to the bottom edge.
 * The sensor is only registered while a falling effect is actually visible.
 */
class TiltSensor(context: Context, private val onTilt: (Float, Float) -> Unit) : SensorEventListener {
    private val sensors = context.getSystemService(Context.SENSOR_SERVICE) as SensorManager
    private val displays = context.getSystemService(Context.DISPLAY_SERVICE) as DisplayManager
    private val sensor = sensors.getDefaultSensor(Sensor.TYPE_GRAVITY)
        ?: sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
    private var wanted = false
    private var hostActive = false
    private var registered = false
    private var lastAt = 0L
    private var lastX = 0f
    private var lastY = 1f

    fun setWanted(value: Boolean) {
        wanted = value
        update()
    }

    fun setHostActive(value: Boolean) {
        hostActive = value
        update()
    }

    private fun update() {
        val s = sensor ?: return
        val on = wanted && hostActive
        if (on == registered) return
        registered = on
        if (on) sensors.registerListener(this, s, SensorManager.SENSOR_DELAY_UI) else sensors.unregisterListener(this)
    }

    override fun onSensorChanged(event: SensorEvent) {
        val now = SystemClock.elapsedRealtime()
        if (now - lastAt < 80) return
        val ax = event.values[0] / SensorManager.GRAVITY_EARTH
        val ay = event.values[1] / SensorManager.GRAVITY_EARTH
        // Device axes report the reaction to gravity: tilting the right edge down gives negative x.
        val (x, y) = when (displays.getDisplay(Display.DEFAULT_DISPLAY)?.rotation) {
            Surface.ROTATION_90 -> Pair(ay, ax)
            Surface.ROTATION_180 -> Pair(ax, -ay)
            Surface.ROTATION_270 -> Pair(-ay, -ax)
            else -> Pair(-ax, ay)
        }
        if (abs(x - lastX) < 0.02f && abs(y - lastY) < 0.02f) return
        lastAt = now
        lastX = x
        lastY = y
        onTilt(x.coerceIn(-1f, 1f), y.coerceIn(-1f, 1f))
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
}
