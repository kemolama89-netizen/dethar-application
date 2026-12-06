package com.dithar.app.voicerecognition

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/** RecognitionErrors.kt, and the continuous session's keep-alive (ContinuousRecognition.kt). */
class RecognitionErrorsTest {
    @Test
    fun aBusyServiceIsRetriedNeverReportedAsAPermissionDenial() {
        // Regression: these were "service-not-allowed", which stopped Voice Tasbeeh with "Microphone permission was denied".
        assertEquals("busy", RecognitionErrors.toWebSpeechCode(4)) // SERVER
        assertEquals("busy", RecognitionErrors.toWebSpeechCode(8)) // RECOGNIZER_BUSY
        assertEquals("busy", RecognitionErrors.toWebSpeechCode(10)) // TOO_MANY_REQUESTS
    }

    @Test
    fun theOtherCodesKeepTheirMeaning() {
        assertEquals("not-allowed", RecognitionErrors.toWebSpeechCode(9))
        assertEquals("audio-capture", RecognitionErrors.toWebSpeechCode(3))
        assertEquals("no-speech", RecognitionErrors.toWebSpeechCode(6))
        assertEquals("no-speech", RecognitionErrors.toWebSpeechCode(7))
        assertEquals("network", RecognitionErrors.toWebSpeechCode(1))
        assertEquals("network", RecognitionErrors.toWebSpeechCode(2))
        for (code in listOf(5, 11, 12, 13, 14, 15, 99)) assertEquals("error", RecognitionErrors.toWebSpeechCode(code))
    }

    @Test
    fun noErrorCodeMeansPermissionDeniedExceptTheRealPermissionError() {
        for (code in 0..20) {
            val mapped = RecognitionErrors.toWebSpeechCode(code)
            assertFalse("code $code", mapped == "service-not-allowed")
            if (code != 9) assertFalse("code $code", mapped == "not-allowed")
        }
    }

    @Test
    fun keepAliveIsSentWellInsideVoiceTasbeehsStallCheck() {
        // useVoiceTasbeeh.ts RECOGNIZER_STALL_THRESHOLD_MS = 15 s: at least two keep-alives fit in it.
        assertTrue(ContinuousRecognitionPolicy.ALIVE_INTERVAL_MS * 2 < 15_000L)
        assertFalse(ContinuousRecognitionPolicy.sendsAlive(nowMs = 10_000, lastSentMs = 6_000))
        assertTrue(ContinuousRecognitionPolicy.sendsAlive(nowMs = 11_000, lastSentMs = 6_000))
        assertTrue(ContinuousRecognitionPolicy.sendsAlive(nowMs = 20_000, lastSentMs = 0))
    }

    @Test
    fun thePluginUsesTheMappingAndSendsTheKeepAliveOnlyFromTheContinuousSession() {
        val src = File("src/main/java/com/dithar/app/voicerecognition/VoiceRecognitionPlugin.kt").readText()
        assertTrue(src.contains("RecognitionErrors.toWebSpeechCode(error)"))
        assertFalse(src.contains("-> \"service-not-allowed\""))
        // One sender, in the continuous listener's onRmsChanged; the default recognizer's stays empty.
        assertEquals(1, Regex("notifyListeners\\(EVENT_ALIVE").findAll(src).count())
        assertEquals(1, Regex("override fun onRmsChanged\\(rmsdB: Float\\) \\{\\}").findAll(src).count())
    }
}
