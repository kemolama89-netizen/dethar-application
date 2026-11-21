package com.dithar.app.prayernotifications

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class NextPrayerPlanTest {
    private val minute = 60_000L
    private fun entry(prayer: String, at: Long) = NextPrayerEntry(prayer, at, "$prayer title", "$prayer text")

    private val entries = listOf(
        entry("fajr", 300 * minute), entry("dhuhr", 700 * minute), entry("asr", 900 * minute),
        entry("maghrib", 1080 * minute), entry("isha", 1170 * minute), entry("fajr", 1740 * minute),
    )

    @Test
    fun `counts down to the first prayer still ahead`() {
        assertEquals("fajr", NextPrayerPlan.next(entries, 0)?.prayer)
        assertEquals("asr", NextPrayerPlan.next(entries, 800 * minute)?.prayer)
        // After Isha: tomorrow's Fajr.
        assertEquals(1740 * minute, NextPrayerPlan.next(entries, 1200 * minute)?.at)
    }

    @Test
    fun `at the prayer's very time it moves on to the next`() {
        assertEquals("asr", NextPrayerPlan.next(entries, 900 * minute - 1)?.prayer)
        assertEquals("maghrib", NextPrayerPlan.next(entries, 900 * minute)?.prayer)
        // The alarm fires just after the time, so it is surely past.
        assertEquals(900 * minute + NextPrayerPlan.AFTER_MILLIS, NextPrayerPlan.refreshAt(entry("asr", 900 * minute)))
    }

    @Test
    fun `a late alarm still lands on the right prayer, and nothing is shown once the days run out`() {
        // Delayed by Doze past Maghrib: straight to Isha, never a countdown past zero.
        assertEquals("isha", NextPrayerPlan.next(entries, 1100 * minute)?.prayer)
        assertNull(NextPrayerPlan.next(entries, 2000 * minute))
        assertNull(NextPrayerPlan.next(emptyList(), 0))
    }

    @Test
    fun `entries out of order are still read in time order`() {
        assertEquals("dhuhr", NextPrayerPlan.next(entries.reversed(), 400 * minute)?.prayer)
    }

    @Test
    fun `swiped away, it stays away for that prayer only`() {
        val asr = entry("asr", 900 * minute)
        assertFalse(NextPrayerPlan.shows(asr, 900 * minute))
        assertTrue(NextPrayerPlan.shows(entry("maghrib", 1080 * minute), 900 * minute))
        assertTrue(NextPrayerPlan.shows(asr, 0))
    }
}
