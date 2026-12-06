package com.dithar.app.audioadhkar

import android.app.NotificationManager.INTERRUPTION_FILTER_ALARMS
import android.app.NotificationManager.INTERRUPTION_FILTER_ALL
import android.app.NotificationManager.INTERRUPTION_FILTER_NONE
import android.app.NotificationManager.INTERRUPTION_FILTER_PRIORITY
import android.app.NotificationManager.INTERRUPTION_FILTER_UNKNOWN
import android.media.AudioManager.RINGER_MODE_NORMAL
import android.media.AudioManager.RINGER_MODE_SILENT
import android.media.AudioManager.RINGER_MODE_VIBRATE
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Automatic Audio Adhkar and the phone's sound mode (the adhan and manual playback are not governed here). */
class SoundModePolicyTest {
    @Test
    fun normalModePlaysAsBefore() {
        assertTrue(SoundModePolicy.allowsAutomaticAdhkar(RINGER_MODE_NORMAL, INTERRUPTION_FILTER_ALL))
        assertNull(SoundModePolicy.quietReason(RINGER_MODE_NORMAL, INTERRUPTION_FILTER_ALL))
    }

    @Test
    fun silentModeDoesNotSound() {
        assertFalse(SoundModePolicy.allowsAutomaticAdhkar(RINGER_MODE_SILENT, INTERRUPTION_FILTER_ALL))
        assertEquals("silent mode", SoundModePolicy.quietReason(RINGER_MODE_SILENT, INTERRUPTION_FILTER_ALL))
    }

    @Test
    fun vibrateModeDoesNotSound() {
        assertFalse(SoundModePolicy.allowsAutomaticAdhkar(RINGER_MODE_VIBRATE, INTERRUPTION_FILTER_ALL))
        assertEquals("vibrate mode", SoundModePolicy.quietReason(RINGER_MODE_VIBRATE, INTERRUPTION_FILTER_ALL))
    }

    @Test
    fun everyDoNotDisturbLevelIsRespected() {
        for (filter in listOf(INTERRUPTION_FILTER_PRIORITY, INTERRUPTION_FILTER_ALARMS, INTERRUPTION_FILTER_NONE)) {
            assertFalse("filter $filter", SoundModePolicy.allowsAutomaticAdhkar(RINGER_MODE_NORMAL, filter))
            assertEquals("Do Not Disturb", SoundModePolicy.quietReason(RINGER_MODE_NORMAL, filter))
        }
    }

    @Test
    fun anUnreadableFilterIsNotTakenForDoNotDisturb() {
        assertTrue(SoundModePolicy.allowsAutomaticAdhkar(RINGER_MODE_NORMAL, INTERRUPTION_FILTER_UNKNOWN))
    }
}
