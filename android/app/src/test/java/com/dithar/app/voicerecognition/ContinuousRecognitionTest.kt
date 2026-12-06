package com.dithar.app.voicerecognition

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/** Voice Tasbeeh's continuous on-device listening (ContinuousRecognition.kt) and its fallback. */
class ContinuousRecognitionTest {
    private val ev = RecognitionEvent.End

    private fun result(text: String, final: Boolean, segment: Int) = RecognitionEvent.Result(text, final, segment)

    // ---- which engine ----

    @Test
    fun continuousOnDeviceOnlyOnAndroid13WithAnOnDeviceServiceThatHasNotFailed() {
        assertTrue(ContinuousRecognitionPolicy.useOnDevice(continuous = true, sdk = 33, onDeviceAvailable = true, onDeviceFailed = false))
        assertTrue(ContinuousRecognitionPolicy.useOnDevice(continuous = true, sdk = 35, onDeviceAvailable = true, onDeviceFailed = false))
    }

    @Test
    fun everythingElseFallsBackToTheDefaultRecognizer() {
        assertFalse(ContinuousRecognitionPolicy.useOnDevice(continuous = true, sdk = 32, onDeviceAvailable = true, onDeviceFailed = false))
        assertFalse(ContinuousRecognitionPolicy.useOnDevice(continuous = true, sdk = 35, onDeviceAvailable = false, onDeviceFailed = false))
        assertFalse(ContinuousRecognitionPolicy.useOnDevice(continuous = true, sdk = 35, onDeviceAvailable = true, onDeviceFailed = true))
        // Global Voice Search never asks for it.
        assertFalse(ContinuousRecognitionPolicy.useOnDevice(continuous = false, sdk = 35, onDeviceAvailable = true, onDeviceFailed = false))
    }

    @Test
    fun theInstalledArabicIsChosenExactlyFirstThenAnyArabicVariant() {
        assertEquals("ar-SA", ContinuousRecognitionPolicy.pickLanguage("ar-SA", listOf("en-US", "ar-SA", "ar-EG")))
        assertEquals("ar_sa", ContinuousRecognitionPolicy.pickLanguage("ar-SA", listOf("ar_sa")))
        assertEquals("ar-EG", ContinuousRecognitionPolicy.pickLanguage("ar-SA", listOf("en-US", "ar-EG")))
        assertEquals("ar", ContinuousRecognitionPolicy.pickLanguage("ar-SA", listOf("ar")))
    }

    @Test
    fun noInstalledArabicMeansTheDefaultRecognizerAndNothingIsDownloaded() {
        assertNull(ContinuousRecognitionPolicy.pickLanguage("ar-SA", emptyList()))
        assertNull(ContinuousRecognitionPolicy.pickLanguage("ar-SA", listOf("en-US", "fr-FR")))
        // "ar" must not match a language whose tag merely starts with the same letters.
        assertNull(ContinuousRecognitionPolicy.pickLanguage("ar-SA", listOf("arn-CL")))
        assertNull(ContinuousRecognitionPolicy.pickLanguage("", listOf("ar-SA")))
    }

    // ---- recognition errors and fallback ----

    @Test
    fun languageErrorsDisableOnDeviceAtAnyPoint() {
        for (ready in listOf(false, true)) {
            assertTrue(ContinuousRecognitionPolicy.disablesOnDevice(12, ready)) // LANGUAGE_NOT_SUPPORTED
            assertTrue(ContinuousRecognitionPolicy.disablesOnDevice(13, ready)) // LANGUAGE_UNAVAILABLE
        }
    }

    @Test
    fun aServiceFailureBeforeReadyDisablesOnDeviceButNotOnceListening() {
        for (code in listOf(4, 5, 11, 14)) {
            assertTrue("code $code", ContinuousRecognitionPolicy.disablesOnDevice(code, hadReadyForSpeech = false))
            assertFalse("code $code", ContinuousRecognitionPolicy.disablesOnDevice(code, hadReadyForSpeech = true))
        }
    }

    @Test
    fun ordinaryRecognitionErrorsNeverDisableOnDevice() {
        for (code in listOf(1, 2, 3, 6, 7, 8, 9, 10)) {
            for (ready in listOf(false, true)) assertFalse("code $code", ContinuousRecognitionPolicy.disablesOnDevice(code, ready))
        }
    }

    @Test
    fun theDefaultRecognizerTakesOverSilentlyOnlyBeforeAnythingReachedVoiceTasbeeh() {
        assertTrue(ContinuousRecognitionPolicy.switchesSilently(13, hadReadyForSpeech = false))
        assertTrue(ContinuousRecognitionPolicy.switchesSilently(5, hadReadyForSpeech = false))
        // Already listening: reported as an error and ended, so Voice Tasbeeh restarts (on the default recognizer).
        assertFalse(ContinuousRecognitionPolicy.switchesSilently(13, hadReadyForSpeech = true))
        assertFalse(ContinuousRecognitionPolicy.switchesSilently(7, hadReadyForSpeech = false))
    }

    // ---- continuous sessions and phrase indexing ----

    @Test
    fun eachPhraseGetsItsOwnSegmentAndItsFinalResultOnce() {
        val s = ContinuousSessionEvents()
        assertEquals(listOf(result("سبحان", false, 0)), s.partial("سبحان"))
        assertEquals(listOf(result("سبحان الله", false, 0)), s.partial("سبحان الله"))
        assertEquals(listOf(result("سبحان الله", true, 0)), s.segmentResult("سبحان الله"))
        // The same words again are the next phrase, not a resend.
        assertEquals(listOf(result("سبحان الله", false, 1)), s.partial("سبحان الله"))
        assertEquals(listOf(result("سبحان الله", true, 1)), s.segmentResult("سبحان الله"))
        assertEquals(listOf(result("سبحان الله", true, 2)), s.segmentResult("سبحان الله"))
        assertEquals(3, s.segment)
        assertFalse(s.ended)
    }

    @Test
    fun theSessionEndsExactlyOnceAndNothingFollows() {
        val s = ContinuousSessionEvents()
        s.segmentResult("الحمد لله")
        assertEquals(listOf(ev), s.endOfSession())
        assertTrue(s.ended)
        assertEquals(emptyList<RecognitionEvent>(), s.endOfSession())
        assertEquals(emptyList<RecognitionEvent>(), s.partial("الله أكبر"))
        assertEquals(emptyList<RecognitionEvent>(), s.segmentResult("الله أكبر"))
        assertEquals(emptyList<RecognitionEvent>(), s.results("الله أكبر"))
        assertEquals(emptyList<RecognitionEvent>(), s.error(7))
    }

    @Test
    fun aServiceThatIgnoresSegmentationStillDeliversItsOnePhraseThenEnds() {
        val s = ContinuousSessionEvents()
        s.partial("لا إله")
        assertEquals(listOf(result("لا إله إلا الله", true, 0), ev), s.results("لا إله إلا الله"))
        assertEquals(emptyList<RecognitionEvent>(), s.endOfSession())
    }

    @Test
    fun anErrorIsReportedOnceThenTheSessionEnds() {
        val s = ContinuousSessionEvents()
        s.segmentResult("سبحان الله")
        assertEquals(listOf(RecognitionEvent.Error(7), ev), s.error(7))
        assertEquals(emptyList<RecognitionEvent>(), s.error(5))
        assertEquals(emptyList<RecognitionEvent>(), s.endOfSession())
    }

    @Test
    fun anAbandonedSessionSendsNothingMore() {
        val s = ContinuousSessionEvents()
        s.abandon()
        assertEquals(emptyList<RecognitionEvent>(), s.partial("سبحان"))
        assertEquals(emptyList<RecognitionEvent>(), s.endOfSession())
        assertEquals(emptyList<RecognitionEvent>(), s.error(13))
    }

    @Test
    fun aStoppedSessionIsAlwaysCutSoonAndTheSupportCheckCanNotHang() {
        assertTrue(ContinuousRecognitionPolicy.STOP_GRACE_MS in 500L..3_000L)
        assertTrue(ContinuousRecognitionPolicy.SUPPORT_CHECK_TIMEOUT_MS in 500L..3_000L)
        // Longer than Voice Tasbeeh's own 60s inactivity timeout, so that normally ends it first.
        assertTrue(ContinuousRecognitionPolicy.SESSION_LENGTH_MS > 60_000L)
    }

    // ---- the plugin wiring (read from the source, as other DITHAR native contract tests do) ----

    private val plugin = File("src/main/java/com/dithar/app/voicerecognition/VoiceRecognitionPlugin.kt").readText()

    @Test
    fun onlyACallerAskingForContinuousGetsTheOnDevicePath() {
        assertTrue(plugin.contains("""val continuous = call.getBoolean("continuous") == true"""))
        assertTrue(plugin.contains("wantsOnDevice(continuous)"))
    }

    @Test
    fun theContinuousRequestAsksForOfflineSegmentedRecognition() {
        assertTrue(plugin.contains("RecognizerIntent.EXTRA_PREFER_OFFLINE, true"))
        assertTrue(plugin.contains("RecognizerIntent.EXTRA_SEGMENTED_SESSION, RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS"))
        assertTrue(plugin.contains("SpeechRecognizer.createOnDeviceSpeechRecognizer(context)"))
    }

    @Test
    fun theDefaultPassIsUnchangedAndSendsNoSegment() {
        // The default recognizer's results go out without a segment number, as before.
        assertTrue(plugin.contains("notifyListeners(EVENT_RESULT, resultEvent(sessionId, text, isFinal = false))"))
        assertTrue(plugin.contains("notifyListeners(EVENT_RESULT, resultEvent(sessionId, text, isFinal = true))"))
        assertFalse(Regex("""private fun doCreateAndStart\(sessionId: String, language: String\)[\s\S]*?EXTRA_PREFER_OFFLINE[\s\S]*?private fun doCreateAndStartOnDevice""").containsMatchIn(plugin))
    }

    @Test
    fun theMuteNeverTouchesTheRingerOrDoNotDisturb() {
        assertFalse(plugin.contains("setRingerMode"))
        assertFalse(plugin.contains("setInterruptionFilter"))
        assertFalse(plugin.contains("STREAM_RING"))
    }
}
