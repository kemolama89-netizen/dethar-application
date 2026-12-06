package com.dithar.app.voicerecognition

/**
 * Android SpeechRecognizer.ERROR_* codes as the Web Speech API's error vocabulary, which both
 * Voice Tasbeeh (useVoiceTasbeeh.ts) and Global Voice Search (voiceSearch.ts) read. Pure, so it
 * runs on the JVM. Int literals: several codes only exist in newer SDK levels.
 *
 * "busy" (2026-12-04): RECOGNIZER_BUSY (8), SERVER (4) and TOO_MANY_REQUESTS (10) mean the
 * recognition service can't take this pass right now, so try again shortly. They used to be
 * reported as "service-not-allowed", so Voice Tasbeeh stopped for good and told the user the
 * microphone permission was denied. Voice Tasbeeh now retries these after a growing pause, for a
 * limited number of attempts. The pause and the restart spacing in VoiceRecognitionPlugin keep
 * TOO_MANY_REQUESTS from recurring. Voice Search shows any code it doesn't know as "failed", which
 * is what it already showed for these.
 */
object RecognitionErrors {
    fun toWebSpeechCode(error: Int): String = when (error) {
        9 -> "not-allowed" // INSUFFICIENT_PERMISSIONS
        3 -> "audio-capture" // AUDIO
        6, 7 -> "no-speech" // SPEECH_TIMEOUT, NO_MATCH
        1, 2 -> "network" // NETWORK_TIMEOUT, NETWORK
        4, 8, 10 -> "busy" // SERVER, RECOGNIZER_BUSY, TOO_MANY_REQUESTS
        else -> "error" // CLIENT 5, SERVER_DISCONNECTED 11, LANGUAGE_* 12/13, …
    }
}
