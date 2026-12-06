package com.dithar.app.audioadhkar

import android.app.NotificationManager
import android.content.Context
import android.media.AudioManager

/**
 * Whether an AUTOMATIC Audio Adhkar session (a scheduled Morning, Evening or Various start, or a
 * cut-off one continuing) may start playing by itself, given the phone's sound mode. Pure, for unit tests.
 *
 * The adhkar play on the media stream, which Android's silent, vibrate and Do Not Disturb modes don't
 * mute by themselves, so the mode is respected here: in silent or vibrate mode, or with Do Not Disturb
 * on (any interruption filter other than "all"), nothing plays — the user gets the existing "tap to
 * start" notification instead (a tap always starts it). Normal mode: unchanged.
 *
 * Not affected, by the owner's decision (2026-11-27): the adhan, which keeps playing in every mode, and
 * anything the user starts by tapping play. The schedule itself is never cancelled. Reading the ringer
 * mode and the interruption filter needs no permission.
 */
object SoundModePolicy {
    /** [ringerMode]: AudioManager.RINGER_MODE_*; [interruptionFilter]: NotificationManager.INTERRUPTION_FILTER_*. */
    fun allowsAutomaticAdhkar(ringerMode: Int, interruptionFilter: Int): Boolean {
        val normal = ringerMode == AudioManager.RINGER_MODE_NORMAL
        // UNKNOWN (0): the filter couldn't be read — not treated as Do Not Disturb.
        val dndOff = interruptionFilter == NotificationManager.INTERRUPTION_FILTER_ALL || interruptionFilter == NotificationManager.INTERRUPTION_FILTER_UNKNOWN
        return normal && dndOff
    }

    /** Why it may not play now, for the diagnostics log; null when it may. */
    fun quietReason(ringerMode: Int, interruptionFilter: Int): String? = when {
        ringerMode == AudioManager.RINGER_MODE_SILENT -> "silent mode"
        ringerMode == AudioManager.RINGER_MODE_VIBRATE -> "vibrate mode"
        !allowsAutomaticAdhkar(ringerMode, interruptionFilter) -> "Do Not Disturb"
        else -> null
    }

    /** The phone's current mode, read without any permission. On failure: as normal (unchanged behaviour). */
    fun current(context: Context): Pair<Int, Int> {
        val ringer = try { context.getSystemService(AudioManager::class.java)?.ringerMode ?: AudioManager.RINGER_MODE_NORMAL } catch (_: Exception) { AudioManager.RINGER_MODE_NORMAL }
        val filter = try { context.getSystemService(NotificationManager::class.java)?.currentInterruptionFilter ?: NotificationManager.INTERRUPTION_FILTER_UNKNOWN } catch (_: Exception) { NotificationManager.INTERRUPTION_FILTER_UNKNOWN }
        return ringer to filter
    }
}
