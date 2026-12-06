package com.dithar.app.floatingtasbeeh

import com.dithar.app.look.AppLook
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import kotlin.math.pow

class FloatingBackgroundsTest {
    private val looks = listOf("classic", "night", "nature", "sunset")

    // WCAG relative luminance and contrast.
    private fun channel(c: Double): Double { val s = c / 255.0; return if (s <= 0.03928) s / 12.92 else ((s + 0.055) / 1.055).pow(2.4) }
    private fun rgb(hex: String): DoubleArray { val n = hex.removePrefix("#").toInt(16); return doubleArrayOf(((n shr 16) and 255).toDouble(), ((n shr 8) and 255).toDouble(), (n and 255).toDouble()) }
    private fun lum(c: DoubleArray) = 0.2126 * channel(c[0]) + 0.7152 * channel(c[1]) + 0.0722 * channel(c[2])
    private fun contrast(a: DoubleArray, b: DoubleArray): Double { val x = lum(a); val y = lum(b); return (maxOf(x, y) + 0.05) / (minOf(x, y) + 0.05) }
    private fun over(top: DoubleArray, alpha: Double, under: DoubleArray) = DoubleArray(3) { top[it] * alpha + under[it] * (1 - alpha) }

    @Test fun `unknown or missing choices are the default, never an error`() {
        assertEquals(FloatingBackgrounds.DEFAULT, FloatingBackgrounds.normalize(null))
        assertEquals(FloatingBackgrounds.DEFAULT, FloatingBackgrounds.normalize("sparkles"))
        for (b in FloatingBackgrounds.BUILT_IN) assertEquals(b.id, FloatingBackgrounds.normalize(b.id))
        assertEquals(FloatingBackgrounds.PHOTO, FloatingBackgrounds.normalize(FloatingBackgrounds.PHOTO))
    }

    @Test fun `every built-in keeps the dhikr and the count readable in every look, with no overlay`() {
        for (look in looks) {
            val c = AppLook.colors(look)
            for (g in FloatingBackgrounds.BUILT_IN) for (stop in g.stops) {
                // The dhikr, hint and labels: normal-text contrast. The count: large-text contrast.
                assertTrue("${g.id} $stop ink in $look", contrast(rgb(c.ink), rgb(stop)) >= 4.5)
                assertTrue("${g.id} $stop gold in $look", contrast(rgb(c.gold), rgb(stop)) >= 3.0)
            }
        }
    }

    @Test fun `a photo stays readable even when it is pure white or pure black under the scrim`() {
        val alpha = FloatingBackgrounds.PHOTO_SCRIM_ALPHA.toDouble()
        for (look in looks) {
            val c = AppLook.colors(look)
            for (photo in listOf("#ffffff", "#000000", "#c6a15b", "#808080")) {
                val bg = over(rgb(c.deepBottom), alpha, rgb(photo))
                assertTrue("ink on $photo in $look", contrast(rgb(c.ink), bg) >= 4.5)
                assertTrue("gold on $photo in $look", contrast(rgb(c.gold), bg) >= 3.0)
            }
        }
    }

    @Test fun `the photo is decoded small - never full size - and covers the screen when drawn`() {
        assertEquals(1, FloatingBackgrounds.sampleSize(1080, 1920))
        assertEquals(2, FloatingBackgrounds.sampleSize(3000, 4000))
        assertEquals(4, FloatingBackgrounds.sampleSize(6000, 8000))
        val (scale, dx, dy) = FloatingBackgrounds.centerCrop(1000, 1000, 1080, 2400)
        assertEquals(2.4f, scale, 0.001f)
        assertTrue(dx <= 0f && dy == 0f)
    }

    @Test fun `the app's own copy matches - gradients, scrim and default veil`() {
        val web = File("../../src/lib/floatingBackgrounds.ts").readText()
        for (g in FloatingBackgrounds.BUILT_IN) {
            val quoted = g.stops.joinToString(", ") { "\"$it\"" }
            assertTrue("${g.id} stops in floatingBackgrounds.ts", web.contains("{ id: \"${g.id}\", stops: [$quoted] }"))
        }
        assertTrue(web.contains("PHOTO_SCRIM_ALPHA = ${FloatingBackgrounds.PHOTO_SCRIM_ALPHA}"))
        assertTrue(web.contains("DEFAULT_VEIL_ALPHA = ${FullScreenCounterView.VEIL_ALPHA}"))
        for (look in looks) {
            val c = AppLook.colors(look)
            assertTrue("$look colours", web.contains("$look: { deep: \"${c.deepBottom}\", ink: \"${c.ink}\", gold: \"${c.gold}\" }"))
        }
    }

    @Test fun `the tab reuses the running counter - activate goes through the state machine, which ignores a repeat`() {
        val service = File("src/main/java/com/dithar/app/floatingtasbeeh/FloatingTasbeehService.kt").readText()
        assertTrue(service.contains("ACTION_ACTIVATE -> go(CounterOverlayRules.Event.ACTIVATE)"))
        assertTrue(service.contains("if (next == mode && event != CounterOverlayRules.Event.START) return"))
        // showFull adds the view only when none exists.
        assertTrue(service.contains("if (fullView == null) {"))
    }
}
