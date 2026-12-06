package com.dithar.app.voicerecognition

/**
 * Voice Tasbeeh's continuous listening (2026-11-29). Pure decisions only, so they run on the JVM.
 *
 * Android's default SpeechRecognizer hears ONE phrase per startListening(): it ends after each
 * phrase (or a few seconds of silence), and Voice Tasbeeh then starts a new pass. Every start and
 * end plays the recognition service's own tone, and speech said while the next pass is starting is
 * lost. On Android 13+ (API 33), when the device has an on-device recognizer with Arabic installed,
 * one segmented session hears phrase after phrase instead: each phrase arrives as its own segment
 * (onSegmentResults), and the session itself only ends when stopped or after [SESSION_LENGTH_MS].
 * Anything else — older Android, no on-device service, Arabic not installed, the check failing or
 * the on-device service refusing to start — uses the default recognizer exactly as before.
 *
 * Only Voice Tasbeeh asks for this (startSession's `continuous`); Global Voice Search never does.
 */
object ContinuousRecognitionPolicy {
    /** EXTRA_SEGMENTED_SESSION, onSegmentResults and checkRecognitionSupport: Android 13. */
    const val MIN_SDK = 33

    /** How long one continuous session asks to last. Voice Tasbeeh's own 60s inactivity timeout normally ends it sooner. */
    const val SESSION_LENGTH_MS = 5 * 60_000L

    /** How long to wait for the on-device service to say which languages it has installed (first use only, then cached). */
    const val SUPPORT_CHECK_TIMEOUT_MS = 2_000L

    /** After stop(), how long a continuous session may take to end on its own before it is cut — a target switch never hangs. */
    const val STOP_GRACE_MS = 1_500L

    /**
     * Keep-alive (2026-12-04). A continuous session sends nothing while the user is silent: no
     * results, and no timeout error, unlike the default recognizer, which ends after a few silent
     * seconds. So Voice Tasbeeh's recognizer-stall check (useVoiceTasbeeh.ts, 15 s) took ordinary
     * silence for a stall. It then tore the session down and started a new one: a needless mic
     * restart, the muted streams briefly restored, and speech lost meanwhile. While the microphone
     * is delivering audio (onRmsChanged), the session now sends an "alive" event at most this
     * often, well inside that 15 s.
     */
    const val ALIVE_INTERVAL_MS = 5_000L

    fun sendsAlive(nowMs: Long, lastSentMs: Long): Boolean = nowMs - lastSentMs >= ALIVE_INTERVAL_MS

    fun useOnDevice(continuous: Boolean, sdk: Int, onDeviceAvailable: Boolean, onDeviceFailed: Boolean): Boolean =
        continuous && sdk >= MIN_SDK && onDeviceAvailable && !onDeviceFailed

    /**
     * The installed on-device language to ask for: the requested tag itself ("ar-SA"), else another
     * variant of the same language ("ar", "ar-EG"). Null when none is installed (nothing is downloaded).
     */
    fun pickLanguage(requested: String, installed: List<String>): String? {
        fun norm(tag: String) = tag.trim().replace('_', '-').lowercase()
        val want = norm(requested)
        if (want.isEmpty()) return null
        installed.firstOrNull { norm(it) == want }?.let { return it }
        val primary = want.substringBefore('-')
        return installed.firstOrNull { norm(it).substringBefore('-') == primary }
    }

    /**
     * True when this on-device error means the on-device service can't serve this language here,
     * so the default recognizer is used from now on: the language isn't supported or available
     * (12, 13) at any point, or the service failed before it was ever ready (SERVER 4, CLIENT 5,
     * SERVER_DISCONNECTED 11, CANNOT_CHECK_SUPPORT 14). An ordinary no-match or timeout is not.
     */
    fun disablesOnDevice(error: Int, hadReadyForSpeech: Boolean): Boolean = when (error) {
        12, 13 -> true
        4, 5, 11, 14 -> !hadReadyForSpeech
        else -> false
    }

    /** Before the session was ever ready nothing reached Voice Tasbeeh yet, so the default recognizer takes over silently. */
    fun switchesSilently(error: Int, hadReadyForSpeech: Boolean): Boolean = disablesOnDevice(error, hadReadyForSpeech) && !hadReadyForSpeech
}

/** What one recognition session tells Voice Tasbeeh. */
sealed class RecognitionEvent {
    /** [segment]: which phrase of the session this text belongs to (0, 1, 2…). */
    data class Result(val text: String, val isFinal: Boolean, val segment: Int) : RecognitionEvent()
    data class Error(val code: Int) : RecognitionEvent()
    object End : RecognitionEvent()
}

/**
 * One continuous session's callbacks, as events: every phrase gets its own segment number, its
 * partial results carry that number, its final result is sent once and then the number moves on.
 * The session ends exactly once (end of session, an error, the service ignoring segmentation, or a
 * stop that timed out), and nothing is sent after it ended.
 */
class ContinuousSessionEvents {
    var segment = 0
        private set
    var ended = false
        private set

    fun partial(text: String): List<RecognitionEvent> =
        if (ended) emptyList() else listOf(RecognitionEvent.Result(text, isFinal = false, segment = segment))

    fun segmentResult(text: String): List<RecognitionEvent> {
        if (ended) return emptyList()
        return listOf(RecognitionEvent.Result(text, isFinal = true, segment = segment)).also { segment += 1 }
    }

    /** onResults: a service that ignored the segmented request heard one phrase, and the session is over. */
    fun results(text: String): List<RecognitionEvent> = end(listOf(RecognitionEvent.Result(text, isFinal = true, segment = segment)))

    fun endOfSession(): List<RecognitionEvent> = end(emptyList())

    fun error(code: Int): List<RecognitionEvent> = end(listOf(RecognitionEvent.Error(code)))

    /** The session is being replaced silently (the default recognizer takes over): nothing more is sent from it. */
    fun abandon() {
        ended = true
    }

    private fun end(before: List<RecognitionEvent>): List<RecognitionEvent> {
        if (ended) return emptyList()
        ended = true
        return before + RecognitionEvent.End
    }
}
