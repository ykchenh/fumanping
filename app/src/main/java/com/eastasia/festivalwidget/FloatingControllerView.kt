package com.eastasia.festivalwidget

import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.util.DisplayMetrics
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.WindowInsets
import android.view.WindowManager
import android.view.animation.DecelerateInterpolator
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Space
import android.widget.TextView
import kotlin.math.abs

/**
 * Draggable edge-snapping floating button + compact glassmorphic quick-switcher panel
 * displayed only while OverlayService is active and MainActivity is in the background.
 */
class FloatingControllerView(
    private val context: Context,
    private val windowManager: WindowManager,
    private val onSelectEffect: (String) -> Unit,
    private val onTogglePause: () -> Unit,
    private val onEnterInteract: () -> Unit,
    private val onExitInteract: () -> Unit,
    private val onOpenMainApp: () -> Unit,
    private val onHideFab: () -> Unit,
    private val onStopOverlay: () -> Unit
) {
    private val density = context.resources.displayMetrics.density.coerceAtLeast(1f)
    private val touchSlop = ViewConfiguration.get(context).scaledTouchSlop
    private val fabSizePx = dp(46)
    private val edgeMarginPx = dp(10)

    private var fabContainer: FrameLayout? = null
    private var fabParams: WindowManager.LayoutParams? = null
    private var statusDotView: View? = null
    private var fabIcon: ImageView? = null
    private var fabBackground: GradientDrawable? = null

    private var panelBackdrop: FrameLayout? = null
    private var panelEffectButtons = mutableMapOf<String, LinearLayout>()
    private var panelPauseButton: TextView? = null
    private var panelStatusBadge: TextView? = null

    private var snapAnimator: ValueAnimator? = null
    private var isFabVisible = false
    private var isPanelOpen = false
    private var interacting = false
    private var currentState = WidgetPrefs.load(context)

    private fun dp(value: Int): Int = (value * density).toInt()

    /** Panel text always follows the selected pack, not the device language. */
    private fun str(resId: Int): String = PackRepo.localized(context).getString(resId)

    private fun screenSize(): Pair<Int, Int> {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val bounds = windowManager.currentWindowMetrics.bounds
            Pair(bounds.width(), bounds.height())
        } else {
            val dm = DisplayMetrics()
            @Suppress("DEPRECATION")
            windowManager.defaultDisplay.getRealMetrics(dm)
            Pair(dm.widthPixels, dm.heightPixels)
        }
    }

    @SuppressLint("ClickableViewAccessibility")
    fun attach() {
        if (fabContainer != null) return

        val (sw, sh) = screenSize()
        val (sideRight, yRatio) = WidgetPrefs.loadFabPosition(context)
        val initX = if (sideRight) sw - fabSizePx - edgeMarginPx else edgeMarginPx
        val minY = (sh * 0.10f).toInt()
        val maxY = (sh * 0.84f).toInt().coerceAtLeast(minY + 1)
        val initY = (sh * yRatio).toInt().coerceIn(minY, maxY)

        val circleBg = GradientDrawable().apply {
            shape = GradientDrawable.OVAL
            setColor(Color.parseColor("#D9560E12"))
            setStroke(dp(1), Color.parseColor("#AAF3C969"))
        }

        fabBackground = circleBg

        val iconView = ImageView(context).apply {
            setImageResource(R.drawable.ic_notification)
            setColorFilter(Color.parseColor("#FFE4A8"))
            scaleType = ImageView.ScaleType.CENTER_INSIDE
            setPadding(dp(11), dp(11), dp(11), dp(11))
        }

        fabIcon = iconView

        val dotDrawable = GradientDrawable().apply {
            shape = GradientDrawable.OVAL
            setColor(Color.parseColor("#5DF2B1"))
            setStroke(dp(1), Color.parseColor("#CC0F2434"))
        }
        val dot = View(context).apply {
            background = dotDrawable
        }
        statusDotView = dot

        val root = FrameLayout(context).apply {
            background = circleBg
            elevation = dp(6).toFloat()
            contentDescription = str(R.string.fab_desc)
            visibility = View.GONE
            addView(
                iconView,
                FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT,
                    FrameLayout.LayoutParams.MATCH_PARENT
                )
            )
            addView(
                dot,
                FrameLayout.LayoutParams(dp(9), dp(9), Gravity.BOTTOM or Gravity.END).apply {
                    rightMargin = dp(4)
                    bottomMargin = dp(4)
                }
            )
        }

        val params = WindowManager.LayoutParams(
            fabSizePx,
            fabSizePx,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = initX
            y = initY
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
        }

        // Smooth drag + click + edge snap touch listener
        var downRawX = 0f
        var downRawY = 0f
        var startWinX = 0
        var startWinY = 0
        var dragging = false

        root.setOnTouchListener { _, event ->
            val lp = fabParams ?: return@setOnTouchListener false
            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    snapAnimator?.cancel()
                    downRawX = event.rawX
                    downRawY = event.rawY
                    startWinX = lp.x
                    startWinY = lp.y
                    dragging = false
                    root.alpha = 1.0f
                    true
                }

                MotionEvent.ACTION_MOVE -> {
                    val dx = event.rawX - downRawX
                    val dy = event.rawY - downRawY
                    if (!dragging && (abs(dx) > touchSlop || abs(dy) > touchSlop)) {
                        dragging = true
                        if (isPanelOpen) dismissPanel()
                    }
                    if (dragging) {
                        val (curW, curH) = screenSize()
                        val clampMaxX = (curW - fabSizePx).coerceAtLeast(0)
                        val clampMinY = (curH * 0.08f).toInt()
                        val clampMaxY = (curH * 0.86f).toInt().coerceAtLeast(clampMinY + 1)
                        lp.x = (startWinX + dx).toInt().coerceIn(0, clampMaxX)
                        lp.y = (startWinY + dy).toInt().coerceIn(clampMinY, clampMaxY)
                        safeUpdateFabLayout()
                    }
                    true
                }

                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                    if (dragging) {
                        snapToNearestEdge()
                    } else if (event.actionMasked == MotionEvent.ACTION_UP) {
                        togglePanel()
                    }
                    if (!isPanelOpen) root.alpha = idleFabAlpha()
                    true
                }

                else -> false
            }
        }

        try {
            windowManager.addView(root, params)
            fabContainer = root
            fabParams = params
            applyFabLook()
            updateFabStatusDot()
        } catch (_: Exception) {
            fabContainer = null
            fabParams = null
        }
    }

    private fun snapToNearestEdge() {
        val lp = fabParams ?: return
        val (curW, curH) = screenSize()
        val centerX = lp.x + fabSizePx / 2
        val snapRight = centerX >= curW / 2
        val targetX = if (snapRight) (curW - fabSizePx - edgeMarginPx).coerceAtLeast(0) else edgeMarginPx
        val yRatio = (lp.y.toFloat() / curH.coerceAtLeast(1).toFloat()).coerceIn(0.12f, 0.82f)
        WidgetPrefs.saveFabPosition(context, snapRight, yRatio)

        snapAnimator?.cancel()
        snapAnimator = ValueAnimator.ofInt(lp.x, targetX).apply {
            duration = 220L
            interpolator = DecelerateInterpolator()
            addUpdateListener { anim ->
                val curLp = fabParams ?: return@addUpdateListener
                curLp.x = anim.animatedValue as Int
                safeUpdateFabLayout()
            }
            start()
        }
    }

    private fun safeUpdateFabLayout() {
        val view = fabContainer ?: return
        val lp = fabParams ?: return
        try {
            windowManager.updateViewLayout(view, lp)
        } catch (_: Exception) {
        }
    }

    fun setVisible(visible: Boolean) {
        isFabVisible = visible
        if (!visible) {
            dismissPanel()
        }
        val view = fabContainer ?: return
        view.post {
            view.visibility = if (visible) View.VISIBLE else View.GONE
        }
    }

    fun refreshState(state: WidgetState) {
        currentState = state
        updateFabStatusDot()
        if (isPanelOpen) {
            updatePanelUi()
        }
    }

    private fun updateFabStatusDot() {
        val dot = statusDotView ?: return
        dot.post {
            val gd = dot.background as? GradientDrawable ?: return@post
            gd.setColor(
                if (currentState.paused) Color.parseColor("#FFB84D")
                else Color.parseColor("#5DF2B1")
            )
        }
    }

    private fun idleFabAlpha(): Float = if (interacting) 1.0f else 0.88f

    /** While touches are captured the ball turns gold and a tap on it only ever means "stop capturing". */
    fun setInteracting(active: Boolean) {
        interacting = active
        if (active) dismissPanel()
        applyFabLook()
    }

    private fun applyFabLook() {
        fabBackground?.apply {
            setColor(Color.parseColor(if (interacting) "#FFF3C969" else "#D9560E12"))
            setStroke(dp(if (interacting) 2 else 1), Color.parseColor(if (interacting) "#FFFFFFFF" else "#AAF3C969"))
        }
        fabIcon?.setColorFilter(Color.parseColor(if (interacting) "#560E12" else "#FFE4A8"))
        fabContainer?.apply {
            alpha = idleFabAlpha()
            contentDescription = str(if (interacting) R.string.interact_exit_desc else R.string.fab_desc)
        }
    }

    private fun togglePanel() {
        if (interacting) {
            onExitInteract()
            return
        }
        if (isPanelOpen) dismissPanel() else showPanel()
    }

    private fun showPanel() {
        if (isPanelOpen || !isFabVisible) return
        val lpFab = fabParams ?: return

        val cardWidth = dp(242)
        val cardBg = GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(18).toFloat()
            setColor(Color.parseColor("#F2360A0D"))
            setStroke(dp(1), Color.parseColor("#66F3C969"))
        }

        val card = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            background = cardBg
            elevation = dp(10).toFloat()
            setPadding(dp(12), dp(12), dp(12), dp(12))
            isClickable = true // consume clicks inside panel
        }

        val insets = panelInsets()
        val backdrop = PanelHost(card, lpFab.y - dp(20)).apply {
            setBackgroundColor(Color.parseColor("#24000000"))
            setPadding(edgeMarginPx, insets.first + dp(8), edgeMarginPx, insets.second + dp(8))
            isClickable = true
            setOnClickListener { dismissPanel() }
        }

        // Header Row
        val headerRow = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        val titleTv = TextView(context).apply {
            text = str(R.string.panel_effects)
            setTextColor(Color.parseColor("#F2FAFF"))
            textSize = 13.5f
            typeface = Typeface.DEFAULT_BOLD
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        val statusBadge = TextView(context).apply {
            textSize = 10.5f
            setPadding(dp(7), dp(2), dp(7), dp(2))
        }
        panelStatusBadge = statusBadge
        headerRow.addView(titleTv)
        headerRow.addView(statusBadge)
        card.addView(headerRow)

        panelEffectButtons.clear()

        // Effects of the selected country pack, three per row, each with its own icon
        val effectList = LinearLayout(context).apply { orientation = LinearLayout.VERTICAL }
        PackRepo.current(context).effects.chunked(3).forEach { effectList.addView(buildEffectRow(it)) }
        // The only weighted child: if the card is taller than the screen allows (landscape, very large fonts)
        // LinearLayout takes the missing height from here and the list scrolls. The action rows keep full size.
        val effectScroll = ScrollView(context).apply {
            overScrollMode = View.OVER_SCROLL_NEVER
            addView(effectList)
        }
        card.addView(
            effectScroll,
            LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        )

        // Divider
        val divider = View(context).apply {
            setBackgroundColor(Color.parseColor("#2AF3C969"))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                dp(1)
            ).apply {
                topMargin = dp(10)
                bottomMargin = dp(9)
            }
        }
        card.addView(divider)

        // Interact mode: let touches reach the effect
        val btnInteract = buildActionChip(str(R.string.panel_interact), danger = false) {
            dismissPanel()
            onEnterInteract()
        }.apply {
            setTextColor(Color.parseColor("#FFF4D4"))
            typeface = Typeface.DEFAULT_BOLD
            (background as GradientDrawable).apply {
                setColor(Color.parseColor("#3DF6C45F"))
                setStroke(dp(1), Color.parseColor("#CCF6C45F"))
            }
        }
        card.addView(
            btnInteract,
            LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dp(6) }
        )

        // Action Row 1: Pause/Resume + Open Main App
        val actRow1 = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(6)
            }
        }
        val btnPause = buildActionChip(str(R.string.panel_pause), danger = false) {
            onTogglePause()
        }
        panelPauseButton = btnPause
        val btnSettings = buildActionChip(str(R.string.panel_open), danger = false) {
            dismissPanel()
            onOpenMainApp()
        }
        actRow1.addView(btnPause, weightedParams(rightMarginDp = 6))
        actRow1.addView(btnSettings, weightedParams(rightMarginDp = 0))
        card.addView(actRow1)

        // Action Row 2: Hide Floating Button + Stop Overlay
        val actRow2 = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
        }
        val btnHide = buildActionChip(str(R.string.panel_hide), danger = false) {
            dismissPanel()
            onHideFab()
        }
        val btnStop = buildActionChip(str(R.string.panel_stop), danger = true) {
            dismissPanel()
            onStopOverlay()
        }
        actRow2.addView(btnHide, weightedParams(rightMarginDp = 6))
        actRow2.addView(btnStop, weightedParams(rightMarginDp = 0))
        card.addView(actRow2)

        // Same side as the ball. The vertical position is decided by PanelHost from the measured height.
        val fabOnRight = (lpFab.x + fabSizePx / 2) >= screenSize().first / 2
        backdrop.addView(
            card,
            FrameLayout.LayoutParams(cardWidth, FrameLayout.LayoutParams.WRAP_CONTENT).apply {
                gravity = Gravity.TOP or (if (fabOnRight) Gravity.RIGHT else Gravity.LEFT)
            }
        )

        val panelParams = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
        }

        try {
            windowManager.addView(backdrop, panelParams)
            panelBackdrop = backdrop
            isPanelOpen = true
            fabContainer?.alpha = 1.0f
            updatePanelUi()
        } catch (_: Exception) {
            panelBackdrop = null
            isPanelOpen = false
        }
    }

    /** Space for the system bars and cutout at the top and bottom of the panel window. */
    private fun panelInsets(): Pair<Int, Int> {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return Pair(dp(28), dp(48))
        val i = windowManager.currentWindowMetrics.windowInsets
            .getInsetsIgnoringVisibility(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
        return Pair(i.top, i.bottom)
    }

    /**
     * Full-screen host of the card. Its padding is the safe area, so FrameLayout limits the card to it, and once the
     * card has its real height the card is moved next to the ball without ever leaving that area. Runs on every
     * layout pass, so rotation, font size, language and number of effects need no special cases.
     */
    @SuppressLint("ViewConstructor")
    private inner class PanelHost(private val card: View, private val idealTop: Int) :
        FrameLayout(this@FloatingControllerView.context) {
        override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
            super.onLayout(changed, left, top, right, bottom)
            val maxTop = (height - paddingBottom - card.height).coerceAtLeast(paddingTop)
            card.offsetTopAndBottom(idealTop.coerceIn(paddingTop, maxTop) - card.top)
        }
    }

    private fun buildEffectRow(items: List<EffectInfo>): LinearLayout {
        val row = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { topMargin = dp(8) }
        }
        for (column in 0 until 3) {
            val params = weightedParams(rightMarginDp = if (column < 2) 5 else 0)
            val info = items.getOrNull(column)
            if (info == null) {
                // Must be a Space: a plain View with WRAP_CONTENT takes all the height it is offered, which
                // pushed every row below off the card in packs whose effect count is not a multiple of three.
                row.addView(Space(context), params)
                continue
            }
            val icon = ImageView(context).apply {
                setImageResource(PackRepo.iconFor(info.id))
                layoutParams = LinearLayout.LayoutParams(dp(26), dp(26))
            }
            val label = TextView(context).apply {
                text = info.shortName
                gravity = Gravity.CENTER
                textSize = 11.5f
                maxLines = 1
            }
            val cell = LinearLayout(context).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                minimumHeight = dp(56)
                contentDescription = info.name
                setPadding(dp(2), dp(7), dp(2), dp(6))
                addView(icon)
                addView(label)
                setOnClickListener {
                    onSelectEffect(info.id)
                    dismissPanel()
                }
            }
            panelEffectButtons[info.id] = cell
            row.addView(cell, params)
        }
        return row
    }

    private fun buildActionChip(label: String, danger: Boolean, onClick: () -> Unit): TextView {
        val bg = GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(10).toFloat()
            if (danger) {
                setColor(Color.parseColor("#38FF5E73"))
                setStroke(dp(1), Color.parseColor("#80FF8594"))
            } else {
                setColor(Color.parseColor("#1AFFFFFF"))
                setStroke(dp(1), Color.parseColor("#38F3C969"))
            }
        }
        return TextView(context).apply {
            text = label
            gravity = Gravity.CENTER
            textSize = 11.5f
            setTextColor(
                if (danger) Color.parseColor("#FFC2CA") else Color.parseColor("#E8F8FC")
            )
            background = bg
            setPadding(dp(6), dp(8), dp(6), dp(8))
            setOnClickListener { onClick() }
        }
    }

    private fun weightedParams(rightMarginDp: Int): LinearLayout.LayoutParams {
        return LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
            rightMargin = dp(rightMarginDp)
        }
    }

    private fun updatePanelUi() {
        val st = currentState
        panelStatusBadge?.post {
            val badgeBg = GradientDrawable().apply {
                shape = GradientDrawable.RECTANGLE
                cornerRadius = dp(99).toFloat()
                if (st.paused) {
                    setColor(Color.parseColor("#33FFB84D"))
                    setStroke(dp(1), Color.parseColor("#88FFB84D"))
                } else {
                    setColor(Color.parseColor("#2E5DF2B1"))
                    setStroke(dp(1), Color.parseColor("#885DF2B1"))
                }
            }
            panelStatusBadge?.background = badgeBg
            panelStatusBadge?.text = str(if (st.paused) R.string.badge_paused else R.string.badge_running)
            panelStatusBadge?.setTextColor(
                if (st.paused) Color.parseColor("#FFE0A6") else Color.parseColor("#C4FFE5")
            )
        }

        panelEffectButtons.forEach { (key, cell) ->
            val active = !st.paused && st.effect == key
            cell.post {
                val bg = GradientDrawable().apply {
                    shape = GradientDrawable.RECTANGLE
                    cornerRadius = dp(10).toFloat()
                    if (active) {
                        setColor(Color.parseColor("#3DF6C45F"))
                        setStroke(dp(1), Color.parseColor("#CCF6C45F"))
                    } else {
                        setColor(Color.parseColor("#14FFFFFF"))
                        setStroke(dp(1), Color.parseColor("#2BF3C969"))
                    }
                }
                cell.background = bg
                (cell.getChildAt(1) as? TextView)?.let { label ->
                    label.setTextColor(Color.parseColor(if (active) "#FFF4D4" else "#F3E6D8"))
                    label.typeface = if (active) Typeface.DEFAULT_BOLD else Typeface.DEFAULT
                }
            }
        }

        panelPauseButton?.post {
            panelPauseButton?.text = str(if (st.paused) R.string.panel_resume else R.string.panel_pause)
        }
    }

    fun dismissPanel() {
        val backdrop = panelBackdrop ?: return
        panelBackdrop = null
        panelEffectButtons.clear()
        panelPauseButton = null
        panelStatusBadge = null
        isPanelOpen = false
        fabContainer?.alpha = idleFabAlpha()
        try {
            windowManager.removeViewImmediate(backdrop)
        } catch (_: Exception) {
            try {
                windowManager.removeView(backdrop)
            } catch (_: Exception) {
            }
        }
    }

    fun destroy() {
        snapAnimator?.cancel()
        snapAnimator = null
        dismissPanel()
        val fab = fabContainer
        fabContainer = null
        fabParams = null
        statusDotView = null
        fabIcon = null
        fabBackground = null
        isFabVisible = false
        if (fab != null) {
            try {
                windowManager.removeViewImmediate(fab)
            } catch (_: Exception) {
                try {
                    windowManager.removeView(fab)
                } catch (_: Exception) {
                }
            }
        }
    }
}
