package com.dithar.app.voicerecognition

import android.Manifest
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.speech.RecognitionListener
import android.speech.RecognitionSupport
import android.speech.RecognitionSupportCallback
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.util.Log
import androidx.annotation.RequiresApi
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback

/**
 * Native replacement for the browser Web Speech API's SpeechRecognition,
 * used by Voice Tasbeeh (src/lib/useVoiceTasbeeh.ts) ONLY on native
 * Android — see nativeSpeechRecognitionAdapter.ts, the sole JS-side
 * consumer of this plugin. Added because Android's embedded WebView
 * accepts a SpeechRecognition session (onstart fires) but never actually
 * engages its recognition backend (onaudiostart/onspeechstart/onresult
 * never fire, confirmed via the temporary pipeline diagnostic) — a
 * platform limitation of embedded WebView, not fixable from JS. This
 * plugin instead drives Android's own `android.speech.SpeechRecognizer`
 * directly, which does not have that limitation.
 *
 * Deliberately thin: this plugin owns ONLY the native recognizer session
 * lifecycle (start/stop/abort one Android "utterance" listening pass,
 * translate its callbacks into events). It knows nothing about dhikr
 * matching, counting, or duplicate prevention — all of that stays
 * entirely inside VoiceTasbeehMatcher (voiceTasbeehMatch.ts), reached via
 * the SAME processSegment() call the browser path already used, now fed
 * by nativeSpeechRecognitionAdapter.ts instead of a real
 * webkitSpeechRecognition object.
 *
 * `sessionId` (a per-session string minted by the JS adapter, not by this
 * plugin) is echoed back on every emitted event and checked against
 * `activeSessionId` before acting on any RecognitionListener callback —
 * this is the SAME staleness-guard pattern useVoiceTasbeeh.ts's own
 * `recognitionRef.current !== recognition` check already uses at the JS
 * level, re-applied here natively so a callback from an already-
 * superseded/aborted SpeechRecognizer instance can never be mistaken for
 * the current one.
 */
@CapacitorPlugin(
    name = "VoiceRecognition",
    permissions = [Permission(strings = [Manifest.permission.RECORD_AUDIO], alias = "microphone")],
)
class VoiceRecognitionPlugin : Plugin() {
    private var recognizer: SpeechRecognizer? = null
    private var activeSessionId: String? = null

    // LIFECYCLE FIX — see doStartSession's own comment. mainHandler
    // schedules the throttled (re)start; pendingStartRunnable/
    // lastRecognizerCreateAtMs are its bookkeeping (cancelled/read from
    // resetForRestart()/hardTeardownRecognizer() and doStartSession —
    // always on the UI thread, so no separate synchronization is needed).
    private val mainHandler = Handler(Looper.getMainLooper())
    private var pendingStartRunnable: Runnable? = null
    private var lastRecognizerCreateAtMs: Long = 0L

    // CONTINUOUS LISTENING (Voice Tasbeeh only, Android 13+) — see ContinuousRecognition.kt.
    // recognizerOnDevice: which kind `recognizer` is (the on-device one, or the default one).
    // onDeviceLanguages: per requested language, the installed on-device tag to use, or null when
    // none — checked once, then cached for the plugin's life. onDeviceFailed: the on-device service
    // refused once (ContinuousRecognitionPolicy.disablesOnDevice), so the default recognizer is used
    // until the app restarts. segmentedEvents/stopGraceRunnable: the running continuous session.
    private var recognizerOnDevice = false
    private val onDeviceLanguages = mutableMapOf<String, String?>()
    private var onDeviceFailed = false
    private var segmentedEvents: ContinuousSessionEvents? = null
    private var stopGraceRunnable: Runnable? = null

    // BLUETOOTH MIC ROUTING — see BluetoothMicRouting.kt's own doc comment
    // for the "does this actually work" caveat: AudioManager.startBluetoothSco
    // is the only public Android API for requesting that voice input route
    // through a Bluetooth headset's SCO microphone, but whether the
    // RecognitionService bound to SpeechRecognizer (typically the Google
    // app, a separate process this plugin does not control) actually
    // honors that request is undocumented and NOT guaranteed by the
    // platform. This is the smallest reliable attempt possible: request the
    // route only when a Bluetooth SCO input device is actually present,
    // track whether WE requested it (scoRequested) so it is torn down
    // exactly once and never left dangling, and never let any part of this
    // throw into the recognition session lifecycle — on any failure this
    // silently falls back to whatever the OS default input already is (the
    // phone mic), exactly matching desired behavior A/C/D from the Batch 5
    // brief.
    private val audioManager: AudioManager by lazy { context.getSystemService(Context.AUDIO_SERVICE) as AudioManager }
    private var scoRequested = false

    // Tracks live Bluetooth SCO connect/disconnect so a headset that drops
    // mid-session is reflected in `scoRequested` instead of leaving it
    // stale — the next startSession() then re-evaluates availability from
    // scratch (isBluetoothScoInputAvailable) rather than assuming the SCO
    // link this plugin last requested is still up. Registered in load(),
    // unregistered in handleOnDestroy() — same lifecycle pairing this
    // plugin already uses for everything else it owns.
    private val scoStateReceiver =
        object : BroadcastReceiver() {
            override fun onReceive(receivedContext: Context?, intent: Intent?) {
                val state = intent?.getIntExtra(AudioManager.EXTRA_SCO_AUDIO_STATE, AudioManager.SCO_AUDIO_STATE_ERROR)
                Log.d(TAG, "bluetoothSco state changed state=$state scoRequested=$scoRequested")
                if (state == AudioManager.SCO_AUDIO_STATE_DISCONNECTED || state == AudioManager.SCO_AUDIO_STATE_ERROR) {
                    scoRequested = false
                }
            }
        }

    // TEMPORARY DIAGNOSTIC — added 2026-09-19 to investigate
    // ERROR_TOO_MANY_REQUESTS still recurring despite the restart-spacing
    // throttle (see doStartSession/doCreateAndStart). identityHashCode lets
    // logcat immediately reveal if Capacitor were ever recreating this
    // plugin object (which would silently reset recognizer/
    // lastRecognizerCreateAtMs and defeat the throttle without any flaw in
    // the guard's own logic) rather than reusing one instance for the
    // Activity's lifetime, as everything above assumes. callSeq gives every
    // logged lifecycle event below a single global ordering, so overlapping
    // calls are unambiguous even when two timestamps happen to collide.
    private val pluginInstanceId = System.identityHashCode(this)
    private val callSeq = java.util.concurrent.atomic.AtomicInteger(0)

    // TEMPORARY DIAGNOSTIC — see pluginInstanceId's own comment above. One
    // shared log line shape for every lifecycle-affecting call
    // (startSession/stopSession/abortSession/resetForRestart/
    // hardTeardownRecognizer/doCreateAndStart's own create/startListening
    // calls), each tagged with its own event name. Always includes the
    // calling thread — Capacitor
    // does not guarantee @PluginMethod calls run on the UI thread, so this
    // also confirms/rules out cross-thread reads of `recognizer` before the
    // `activity.runOnUiThread { … }` hop.
    private fun lifecycleLog(event: String, sessionId: String?, extra: String = "") {
        Log.d(
            TAG,
            "$event seq=${callSeq.incrementAndGet()} pluginInstance=$pluginInstanceId thread=${Thread.currentThread().name} " +
                "tRealtime=${SystemClock.elapsedRealtime()} sessionId=$sessionId activeSessionId=$activeSessionId recognizerNonNull=${recognizer != null}" +
                (if (extra.isEmpty()) "" else " $extra"),
        )
    }

    override fun load() {
        super.load()
        // A previous session ended without restoring its mute (the app was killed): undo it now.
        RecognitionSoundsPolicy.decode(mutePrefs.getString(KEY_MUTED_STREAMS, null)).takeIf { it.isNotEmpty() }?.let { unmuteStreams(it) }
        try {
            context.registerReceiver(scoStateReceiver, IntentFilter(AudioManager.ACTION_SCO_AUDIO_STATE_UPDATED))
        } catch (e: Exception) {
            // Best-effort only — never block plugin load over this; a
            // failure here just means SCO disconnects won't be observed
            // live, not that recognition itself breaks.
            Log.w(TAG, "failed to register bluetoothSco state receiver", e)
        }
    }

    // Bluetooth SCO input availability check — see BluetoothMicRouting.kt.
    // Wrapped defensively: AudioManager.getDevices is a real device/OS call
    // (unlike the pure decision function it feeds), so any unexpected
    // failure here must never propagate into the recognition path — it
    // just means this session proceeds without attempting Bluetooth
    // routing, i.e. the phone mic, satisfying desired behavior A.
    private fun isBluetoothScoInputAvailable(): Boolean =
        try {
            val types = audioManager.getDevices(AudioManager.GET_DEVICES_INPUTS).map { it.type }
            BluetoothMicRouting.hasBluetoothScoInput(types)
        } catch (e: Exception) {
            Log.w(TAG, "bluetoothSco availability check failed", e)
            false
        }

    // Requests the Bluetooth SCO audio route ONLY when a headset mic is
    // actually available right now, and only once per feature-session
    // (idempotent via scoRequested — an ordinary restart between dhikr
    // target switches must not repeatedly toggle SCO on/off, which would
    // add latency and an audible click on some headsets). Desired behavior
    // B: attempts the route when available; behavior A: a no-op — and thus
    // silently the phone mic — when no Bluetooth headset mic is present.
    private fun startBluetoothScoIfAvailable() {
        if (scoRequested) return
        if (!isBluetoothScoInputAvailable()) return
        try {
            audioManager.startBluetoothSco()
            audioManager.isBluetoothScoOn = true
            scoRequested = true
            Log.d(TAG, "bluetoothSco route requested")
        } catch (e: Exception) {
            // Never fatal — desired behavior D: connecting/disconnecting a
            // headset must not break Voice Tasbeeh. Falls back to whatever
            // input is already active.
            Log.w(TAG, "bluetoothSco route request failed, falling back to default mic", e)
            scoRequested = false
        }
    }

    // Releases the Bluetooth SCO route — called only from a REAL teardown
    // (hardTeardownRecognizer), never on an ordinary restart, mirroring
    // that method's own recognizer-reuse reasoning: the SCO link should
    // stay up across a dhikr target switch, not be torn down and
    // re-requested on every restart.
    private fun stopBluetoothScoIfRequested() {
        if (!scoRequested) return
        try {
            audioManager.isBluetoothScoOn = false
            audioManager.stopBluetoothSco()
        } catch (e: Exception) {
            Log.w(TAG, "bluetoothSco route teardown failed (non-fatal)", e)
        } finally {
            scoRequested = false
        }
    }

    // LISTENING START/STOP CHIME SUPPRESSION — the audible tone the user
    // hears on every restart is NOT played by this app (grep confirms no
    // app-side Audio/MediaPlayer/SoundPool/beep code exists anywhere in
    // this codebase, web or native). It's the platform's own default
    // android.speech.RecognitionService implementation (normally the
    // Google app SpeechRecognizer.createSpeechRecognizer(context) binds
    // to) playing its built-in start/stop earcons on every
    // startListening()/end-of-session pair — behavior owned entirely by
    // that separate, out-of-process service, with no documented
    // SpeechRecognizer/RecognizerIntent extra to disable it. Since this
    // plugin's restart cadence means a fresh startListening() call (and
    // thus a fresh earcon pair) fires on every dhikr repetition/no-speech
    // cycle — not just on a genuine target switch — that's exactly why
    // it reads as constant/"especially noticeable" during normal use.
    //
    // Mitigation, not a guaranteed fix: several community reports for this
    // exact platform behavior mute AudioManager.STREAM_MUSIC (the stream
    // most commonly reported to carry these earcons) for the duration of
    // an active recognition session; there is no OFFICIAL Android
    // documentation confirming that stream on every OEM/Android version.
    // Kept muted continuously from the first startSession() of a feature-
    // session through to hardTeardownRecognizer() (not toggled on every
    // ordinary restart — see stopBluetoothScoIfRequested's own reasoning
    // for the identical lifecycle choice) rather than bracketed tightly
    // around each individual startListening() call, since the earcons'
    // exact native timing relative to each callback is not something this
    // plugin can observe. KNOWN TRADE-OFF: this also silences any OTHER
    // app's music/media on STREAM_MUSIC for as long as Voice Tasbeeh is
    // actively listening — there is no way to mute only the recognizer's
    // own earcon and nothing else through the public AudioManager API.
    // The streams this session muted (see RecognitionSoundsPolicy), saved so a
    // session cut off by the app being killed is undone at the next load().
    private val mutedStreams = mutableListOf<Int>()
    private val mutePrefs by lazy { context.getSharedPreferences(MUTE_PREFS, Context.MODE_PRIVATE) }

    // The delayed restore after a stop (see scheduleUnmuteAfterStop); a session starting meanwhile cancels it.
    private var pendingUnmute: Runnable? = null

    private fun cancelPendingUnmute() {
        pendingUnmute?.let { mainHandler.removeCallbacks(it) }
        pendingUnmute = null
    }

    /**
     * After a stop: the streams are restored only once the recognition service's own closing tone has
     * played into the mute (RecognitionSoundsPolicy.UNMUTE_AFTER_STOP_MS). The saved record
     * (KEY_MUTED_STREAMS) stays meanwhile, so a kill before then is still undone at the next load().
     */
    private fun scheduleUnmuteAfterStop() {
        cancelPendingUnmute()
        if (mutedStreams.isEmpty()) return
        val restore = Runnable {
            pendingUnmute = null
            unmuteListeningChimeIfMuted()
        }
        pendingUnmute = restore
        mainHandler.postDelayed(restore, RecognitionSoundsPolicy.UNMUTE_AFTER_STOP_MS)
    }

    private fun muteListeningChimeIfNeeded() {
        // Listening again before a stop's delayed restore: the mute already in place simply stays.
        cancelPendingUnmute()
        if (mutedStreams.isNotEmpty()) return
        // Another app playing a video or song keeps its sound: media is left alone then.
        val otherMediaPlaying = try { audioManager.isMusicActive } catch (_: Exception) { true }
        // Found once on this device: system sounds follow the ringer, so muting them would change it — never tried again.
        val systemLinkedToRinger = mutePrefs.getBoolean(KEY_SYSTEM_LINKED_TO_RINGER, false)
        for (stream in RecognitionSoundsPolicy.streamsToMute(otherMediaPlaying, systemLinkedToRinger)) {
            try {
                if (audioManager.isStreamMute(stream)) continue // the user's own mute: not ours to undo
                val ringerBefore = audioManager.ringerMode
                audioManager.adjustStreamVolume(stream, AudioManager.ADJUST_MUTE, 0)
                if (!RecognitionSoundsPolicy.keepMute(ringerBefore, audioManager.ringerMode)) {
                    // This stream is the ringer on this device: muting it changed the ringer mode. Undo and skip.
                    audioManager.adjustStreamVolume(stream, AudioManager.ADJUST_UNMUTE, 0)
                    if (stream == RecognitionSoundsPolicy.STREAM_SYSTEM) mutePrefs.edit().putBoolean(KEY_SYSTEM_LINKED_TO_RINGER, true).apply()
                    Log.d(TAG, "listening chime: stream $stream skipped (it would change the ringer mode)")
                    continue
                }
                mutedStreams += stream
            } catch (e: Exception) {
                // Never fatal (e.g. a SecurityException where Do Not Disturb rules apply): recognition must keep working.
                Log.w(TAG, "listening chime: couldn't mute stream $stream (non-fatal)", e)
            }
        }
        mutePrefs.edit().putString(KEY_MUTED_STREAMS, RecognitionSoundsPolicy.encode(mutedStreams)).commit()
        Log.d(TAG, "listening chime mute: streams $mutedStreams")
    }

    private fun unmuteListeningChimeIfMuted() {
        cancelPendingUnmute()
        if (mutedStreams.isEmpty()) return
        unmuteStreams(mutedStreams.toList())
        mutedStreams.clear()
    }

    private fun unmuteStreams(streams: List<Int>) {
        for (stream in streams) {
            try {
                audioManager.adjustStreamVolume(stream, AudioManager.ADJUST_UNMUTE, 0)
            } catch (e: Exception) {
                Log.w(TAG, "failed to restore stream $stream after a voice session (non-fatal)", e)
            }
        }
        mutePrefs.edit().remove(KEY_MUTED_STREAMS).commit()
    }

    @PluginMethod
    fun isAvailable(call: PluginCall) {
        val result = JSObject()
        result.put("available", SpeechRecognizer.isRecognitionAvailable(context))
        call.resolve(result)
    }

    @PluginMethod
    fun startSession(call: PluginCall) {
        // TEMPORARY DIAGNOSTIC — see pluginInstanceId's own comment above.
        // Logged before the permission check so EVERY JS-triggered call
        // attempt is captured, even one that ends up routed through the
        // async requestPermissionForAlias callback path.
        lifecycleLog("startSession:entry", call.getString("sessionId"))
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", call, "startSessionPermsCallback")
            return
        }
        doStartSession(call)
    }

    @PermissionCallback
    private fun startSessionPermsCallback(call: PluginCall) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) {
            doStartSession(call)
        } else {
            // A clear, distinguishable rejection — nativeSpeechRecognitionAdapter.ts
            // maps a rejected startSession() to firing onerror("not-allowed"),
            // the same status branch a genuine browser permission denial
            // already used, so this surfaces through the existing
            // status/message UI unchanged.
            call.reject("Microphone permission was denied")
        }
    }

    private fun doStartSession(call: PluginCall) {
        val sessionId = call.getString("sessionId")
        val language = call.getString("language") ?: DEFAULT_LANGUAGE
        // Voice Tasbeeh asks for one continuous session; Global Voice Search never sends it.
        val continuous = call.getBoolean("continuous") == true
        if (sessionId == null) {
            call.reject("sessionId is required")
            return
        }

        // TEMPORARY DIAGNOSTIC — see pluginInstanceId's own comment above.
        lifecycleLog("doStartSession:entry", sessionId)

        // TEMPORARY DIAGNOSTIC — added 2026-09-19 to investigate the
        // "onstart=0 onerror=1610" APK report (recognition fails before
        // ever reaching onReadyForSpeech). Read-only logging only; no
        // behavior below is changed by it. Capture via
        // `adb logcat -s DitharVoiceRecog`.
        //
        // LATENCY FIX — added 2026-09-19. This used to also log
        // `boundServices=${describeBoundRecognitionServices()}` (a
        // PackageManager.queryIntentServices() scan) and a separate
        // `micDiagnostics` line that opened a throwaway AudioRecord and
        // queried AppOpsManager/AudioManager — all added to investigate a
        // suspected ERROR_AUDIO. That investigation concluded the real,
        // persistent blocker was actually ERROR_TOO_MANY_REQUESTS (see the
        // restart-spacing throttle below), never audio hardware — so this
        // real, synchronous system I/O (package manager scan + audio HAL
        // open/close + two binder calls) was running on EVERY single
        // session start, INCLUDING the one immediately after a dhikr
        // target switch, adding real, measurable latency before the
        // SpeechRecognizer itself was even created. Removed now that the
        // investigation it served is concluded; `isRecognitionAvailable`
        // alone is kept since the availability gate below needs it anyway.
        val availableForRecognition = SpeechRecognizer.isRecognitionAvailable(context)
        Log.d(
            TAG,
            "startSession sessionId=$sessionId language=$language " +
                "isRecognitionAvailable=$availableForRecognition previousRecognizerActive=${recognizer != null}",
        )

        if (!availableForRecognition) {
            // A device with no bound android.speech.RecognitionService at
            // all (no Google app / no equivalent installed) — distinct
            // from a permission problem. Mapped by the JS adapter to
            // onerror("service-not-allowed"), the same code the Web
            // Speech API spec itself uses for "the recognition service
            // refused," so this is a spec-accurate reuse, not a hack.
            call.reject("No speech recognition service is available on this device")
            return
        }

        activity.runOnUiThread {
            // LIFECYCLE FIX — added 2026-09-19. CONFIRMED root cause (real
            // device logcat): three sessions were starting within
            // milliseconds of each other while the previous recognizer was
            // still active, tripping Android's own
            // ERROR_TOO_MANY_REQUESTS(10) throttle before onReadyForSpeech
            // ever fired. SpeechRecognizer.destroy() only REQUESTS teardown
            // — it does not block until the recognition service has
            // actually released the session — so immediately
            // creating+starting a new one back-to-back on the same tick
            // (the previous, simpler version of this code) could hit that
            // OS-level rate limit on any fast restart cycle (e.g. a
            // recognizer that errors out repeatedly with near-zero gap
            // between attempts).
            //
            // Fix: never let two createSpeechRecognizer()+startListening()
            // calls happen closer together than MIN_RESTART_INTERVAL_MS.
            // Deliberately NOT a flat delay on every restart (that would
            // needlessly slow down ordinary restarts, which are already
            // naturally spaced by real seconds-long recognition sessions)
            // — only the REMAINING time needed to reach that minimum is
            // waited, so a normal, well-spaced restart still runs
            // immediately with zero added latency.
            val hadPreviousRecognizer = recognizer != null
            // LATENCY FIX — added 2026-09-20. resetForRestart(), NOT
            // hardTeardownRecognizer() — see resetForRestart's own comment
            // for why an ordinary restart deliberately keeps the
            // SpeechRecognizer object alive for doCreateAndStart to reuse,
            // instead of destroying it here.
            resetForRestart()
            // BLUETOOTH MIC ROUTING — see startBluetoothScoIfAvailable's own
            // comment. Attempted on every session start (first start AND
            // every later restart) but only actually requests the route
            // once (scoRequested guard) — cheap to call here unconditionally.
            startBluetoothScoIfAvailable()
            // LISTENING CHIME SUPPRESSION — see muteListeningChimeIfNeeded's
            // own comment. Same "attempt on every start, only actually acts
            // once" idempotent pattern as the Bluetooth routing call above.
            // Only while the Tasbeeh screen's "Recognition Sounds" switch is
            // off (RecognitionSoundsPolicy); switched on, the stream is left
            // alone — and restored if an earlier pass had muted it.
            if (RecognitionSoundsPolicy.muteWhileListening(call.getBoolean("recognitionSounds"))) {
                muteListeningChimeIfNeeded()
            } else {
                unmuteListeningChimeIfMuted()
            }
            activeSessionId = sessionId

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && wantsOnDevice(continuous)) {
                // CONTINUOUS LISTENING — which installed on-device language to use (checked once,
                // then cached); none → the default recognizer, exactly as before.
                resolveOnDeviceLanguage(sessionId, language) { tag -> scheduleStart(sessionId, language, tag, hadPreviousRecognizer || recognizer != null) }
            } else {
                scheduleStart(sessionId, language, null, hadPreviousRecognizer)
            }
            call.resolve()
        }
    }

    // The restart-spacing throttle (see doStartSession's LIFECYCLE FIX comment), then the start
    // itself: the on-device continuous session when [onDeviceLanguage] is known, else the default
    // recognizer (doCreateAndStart, unchanged).
    private fun scheduleStart(sessionId: String, language: String, onDeviceLanguage: String?, hadPreviousRecognizer: Boolean) {
        val start = {
            if (onDeviceLanguage != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) doCreateAndStartOnDevice(sessionId, language, onDeviceLanguage)
            else doCreateAndStart(sessionId, language)
        }
        val elapsedSinceLastCreate = SystemClock.elapsedRealtime() - lastRecognizerCreateAtMs
        val waitMs = if (hadPreviousRecognizer) (MIN_RESTART_INTERVAL_MS - elapsedSinceLastCreate).coerceAtLeast(0) else 0L

        if (waitMs > 0) {
            // Busy/starting guard: a still-pending scheduled start from
            // an EARLIER call (there shouldn't be one — resetForRestart()
            // above just cancelled it — but this stays correct even if
            // that ordering ever changes) is superseded by this newest
            // request; only the latest request is ever allowed to
            // actually run, same "always the newest, discard the rest"
            // rule the JS side already applies to its own instances.
            Log.d(
                TAG,
                "doStartSession throttling restart sessionId=$sessionId waitMs=$waitMs " +
                    "(previous recognizer created ${elapsedSinceLastCreate}ms ago — enforcing ${MIN_RESTART_INTERVAL_MS}ms minimum spacing to avoid ERROR_TOO_MANY_REQUESTS)",
            )
            val runnable = Runnable {
                pendingStartRunnable = null
                // Superseded while waiting (a newer startSession, or a
                // stop/abort, arrived before this fired) — a no-op.
                if (activeSessionId == sessionId) start()
            }
            pendingStartRunnable = runnable
            mainHandler.postDelayed(runnable, waitMs)
        } else {
            start()
        }
    }

    // Actually creates and starts the native SpeechRecognizer for
    // `sessionId` — split out from doStartSession so the throttle above can
    // call it either immediately or after the minimum-spacing delay.
    private fun doCreateAndStart(sessionId: String, language: String) {
        // LATENCY FIX — added 2026-09-20 to investigate the reported "first
        // word/repetition missed right after a dhikr switch". CONFIRMED
        // cause: every restart (target-switch included) was destroying the
        // previous SpeechRecognizer and constructing a brand-new one, which
        // has to (re)bind to the recognition service from scratch — the
        // dominant cost in "ready for speech" latency. By the time this
        // function runs, the PREVIOUS session (if any) has always already
        // concluded (onResults/onError already fired — that's what
        // triggers the JS-side onend that leads to every restart except
        // the very first), so there is nothing to lose by reusing it:
        // Android's own documented SpeechRecognizer usage pattern is
        // exactly this — call startListening() again on the SAME instance
        // for a new pass; destroy() is only for when it won't be used
        // again (see hardTeardownRecognizer, used by abortSession/
        // handleOnDestroy, never here). This skips the service (re)bind
        // entirely on a warm restart. Orthogonal to, and layered
        // underneath, the MIN_RESTART_INTERVAL_MS throttle above — that
        // throttle guards startListening() CALL RATE, not object identity,
        // so reuse cannot reintroduce ERROR_TOO_MANY_REQUESTS. At no point
        // does this create a second live recognizer — `recognizer` is
        // still exactly one reference, reused rather than replaced.
        // TEMPORARY DIAGNOSTIC — see pluginInstanceId's own comment above.
        // An on-device recognizer left from a continuous session is not reused for a default pass.
        if (recognizerOnDevice) releaseRecognizer()
        segmentedEvents = null
        val existingRecognizer = recognizer
        lifecycleLog("doCreateAndStart:beforeCreateOrReuse", sessionId, "reusing=${existingRecognizer != null}")
        lastRecognizerCreateAtMs = SystemClock.elapsedRealtime()
        val newRecognizer = existingRecognizer ?: SpeechRecognizer.createSpeechRecognizer(context)
        recognizer = newRecognizer
        lifecycleLog("doCreateAndStart:afterCreateOrReuse", sessionId, "reused=${existingRecognizer != null}")

        // TEMPORARY DIAGNOSTIC — see startSession's own log line above.
        // Proves/disproves whether onReadyForSpeech is EVER reached for
        // this session before it errors out.
        var hadReadyForSpeech = false

        newRecognizer.setRecognitionListener(
            object : RecognitionListener {
                private fun isCurrent() = activeSessionId == sessionId

                override fun onReadyForSpeech(params: Bundle?) {
                    if (!isCurrent()) return
                    hadReadyForSpeech = true
                    Log.d(TAG, "onReadyForSpeech sessionId=$sessionId")
                    notifyListeners(EVENT_SESSION_START, sessionEvent(sessionId))
                }

                override fun onBeginningOfSpeech() {
                    if (!isCurrent()) return
                    notifyListeners(EVENT_SPEECH_START, sessionEvent(sessionId))
                }

                override fun onEndOfSpeech() {
                    if (!isCurrent()) return
                    notifyListeners(EVENT_SPEECH_END, sessionEvent(sessionId))
                }

                override fun onPartialResults(partialResults: Bundle?) {
                    if (!isCurrent()) return
                    val text = bestTranscript(partialResults)
                    notifyListeners(EVENT_RESULT, resultEvent(sessionId, text, isFinal = false))
                }

                override fun onResults(results: Bundle?) {
                    if (!isCurrent()) return
                    val text = bestTranscript(results)
                    notifyListeners(EVENT_RESULT, resultEvent(sessionId, text, isFinal = true))
                    // Android's onResults always concludes this
                    // listening session — no further callback follows
                    // it — exactly like the browser firing a final
                    // onresult immediately before its own onend for
                    // the same session.
                    notifyListeners(EVENT_SESSION_END, sessionEvent(sessionId))
                }

                override fun onError(error: Int) {
                    if (!isCurrent()) return
                    // TEMPORARY DIAGNOSTIC — see startSession's log line
                    // above. `mapErrorCode` below collapses the real
                    // Android SpeechRecognizer.ERROR_* int into the Web
                    // Speech API's small onerror vocabulary (by design,
                    // so useVoiceTasbeeh.ts's existing status mapping
                    // keeps working unchanged) — which also means that
                    // vocabulary alone cannot tell two very different
                    // native failures apart. rawErrorName/hadReadyForSpeech
                    // are logged here AND round-tripped to JS via the
                    // spec's own SpeechRecognitionErrorEvent.message
                    // field (never consumed by any matching/lifecycle
                    // decision — purely for the diagnostic panel/log).
                    val rawName = describeErrorCode(error)
                    Log.e(TAG, "onError sessionId=$sessionId rawCode=$error rawName=$rawName hadReadyForSpeech=$hadReadyForSpeech")
                    notifyListeners(
                        EVENT_ERROR,
                        errorEvent(sessionId, mapErrorCode(error), message = "android:$error:$rawName readyForSpeech=$hadReadyForSpeech"),
                    )
                    // Same reasoning as onResults above: an error also
                    // always ends this listening session.
                    notifyListeners(EVENT_SESSION_END, sessionEvent(sessionId))
                }

                override fun onRmsChanged(rmsdB: Float) {}

                override fun onBufferReceived(buffer: ByteArray?) {}

                override fun onEvent(eventType: Int, params: Bundle?) {}
            },
        )

        val intent =
            Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                putExtra(RecognizerIntent.EXTRA_LANGUAGE, language)
                putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
                putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, context.packageName)
            }
        // TEMPORARY DIAGNOSTIC — see pluginInstanceId's own comment above.
        // startListening() itself can throw synchronously
        // (SecurityException, IllegalArgumentException) rather than
        // going through onError at all — previously unlogged, which
        // could silently swallow a real cause distinct from any
        // RecognitionListener callback.
        lifecycleLog("doCreateAndStart:beforeStartListening", sessionId)
        try {
            newRecognizer.startListening(intent)
            lifecycleLog("doCreateAndStart:startListeningReturned", sessionId)
        } catch (e: Exception) {
            lifecycleLog("doCreateAndStart:startListeningThrew", sessionId, "exception=${e.message}")
        }
    }

    @PluginMethod
    fun stopSession(call: PluginCall) {
        // TEMPORARY DIAGNOSTIC — see pluginInstanceId's own comment above.
        lifecycleLog("stopSession:entry", activeSessionId)
        activity.runOnUiThread {
            // Graceful stop — Android finishes processing already-captured
            // audio and still delivers a final onResults/onError (and thus
            // sessionEnd) for it, same "let it finish" contract the
            // browser path's stop() (vs abort()) relies on for a
            // trailing completion at a target switch.
            lifecycleLog("stopSession:beforeStopListening", activeSessionId)
            recognizer?.stopListening()
            lifecycleLog("stopSession:afterStopListening", activeSessionId)
            armStopGrace()
        }
        call.resolve()
    }

    // ---- CONTINUOUS LISTENING (Voice Tasbeeh, Android 13+) — see ContinuousRecognition.kt ----

    @RequiresApi(Build.VERSION_CODES.TIRAMISU)
    private fun wantsOnDevice(continuous: Boolean): Boolean {
        if (!continuous) return false
        val available = try { SpeechRecognizer.isOnDeviceRecognitionAvailable(context) } catch (_: Exception) { false }
        return ContinuousRecognitionPolicy.useOnDevice(continuous, Build.VERSION.SDK_INT, available, onDeviceFailed)
    }

    /** Calls [then] with the installed on-device tag for [language], or null (→ the default recognizer). Asked once, then cached. */
    @RequiresApi(Build.VERSION_CODES.TIRAMISU)
    private fun resolveOnDeviceLanguage(sessionId: String, language: String, then: (String?) -> Unit) {
        if (onDeviceLanguages.containsKey(language)) return then(onDeviceLanguages[language])
        val probe = onDeviceRecognizer() ?: return then(null)
        object : Runnable, RecognitionSupportCallback {
            private var done = false

            fun begin() {
                mainHandler.postDelayed(this, ContinuousRecognitionPolicy.SUPPORT_CHECK_TIMEOUT_MS)
                val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(RecognizerIntent.EXTRA_LANGUAGE, language)
                try {
                    probe.checkRecognitionSupport(intent, context.mainExecutor, this)
                } catch (e: Exception) {
                    Log.w(TAG, "continuous: support check threw (default recognizer used)", e)
                    finish(null)
                }
            }

            private fun finish(tag: String?) {
                if (done) return
                done = true
                mainHandler.removeCallbacks(this)
                onDeviceLanguages[language] = tag
                Log.d(TAG, "continuous: on-device language for $language = $tag")
                // A newer start, or a stop, arrived meanwhile: that one decides for itself.
                if (activeSessionId == sessionId) then(tag)
            }

            override fun run() = finish(null) // no answer in time

            override fun onSupportResult(recognitionSupport: RecognitionSupport) {
                Log.d(TAG, "continuous: installed=${recognitionSupport.installedOnDeviceLanguages} pending=${recognitionSupport.pendingOnDeviceLanguages}")
                finish(ContinuousRecognitionPolicy.pickLanguage(language, recognitionSupport.installedOnDeviceLanguages))
            }

            override fun onError(error: Int) {
                Log.w(TAG, "continuous: support check error=$error (default recognizer used)")
                finish(null)
            }
        }.begin()
    }

    /** The on-device recognizer, reusing the current one when it is already on-device; null when it can't be created. */
    @RequiresApi(Build.VERSION_CODES.TIRAMISU)
    private fun onDeviceRecognizer(): SpeechRecognizer? {
        recognizer?.let { if (recognizerOnDevice) return it }
        releaseRecognizer()
        return try {
            SpeechRecognizer.createOnDeviceSpeechRecognizer(context).also {
                recognizer = it
                recognizerOnDevice = true
                lastRecognizerCreateAtMs = SystemClock.elapsedRealtime() // counted by the restart spacing
            }
        } catch (e: Exception) {
            Log.w(TAG, "continuous: on-device recognizer unavailable (default recognizer used)", e)
            onDeviceFailed = true
            null
        }
    }

    private fun releaseRecognizer() {
        recognizer?.let {
            try {
                it.cancel()
                it.destroy()
            } catch (e: Exception) {
                Log.w(TAG, "releasing recognizer failed (non-fatal)", e)
            }
        }
        recognizer = null
        recognizerOnDevice = false
    }

    /** One continuous on-device session: phrase after phrase, each its own segment, until stopped. */
    @RequiresApi(Build.VERSION_CODES.TIRAMISU)
    private fun doCreateAndStartOnDevice(sessionId: String, language: String, onDeviceLanguage: String) {
        lastRecognizerCreateAtMs = SystemClock.elapsedRealtime()
        val r = onDeviceRecognizer() ?: return doCreateAndStart(sessionId, language)
        val events = ContinuousSessionEvents()
        segmentedEvents = events
        var hadReadyForSpeech = false
        var lastAliveAtMs = 0L
        lifecycleLog("continuous:start", sessionId, "language=$onDeviceLanguage")

        r.setRecognitionListener(
            object : RecognitionListener {
                private fun isCurrent() = activeSessionId == sessionId && segmentedEvents === events

                override fun onReadyForSpeech(params: Bundle?) {
                    if (!isCurrent() || events.ended) return
                    hadReadyForSpeech = true
                    lastAliveAtMs = SystemClock.elapsedRealtime()
                    notifyListeners(EVENT_SESSION_START, sessionEvent(sessionId))
                }

                override fun onBeginningOfSpeech() {
                    if (isCurrent() && !events.ended) notifyListeners(EVENT_SPEECH_START, sessionEvent(sessionId))
                }

                override fun onEndOfSpeech() {
                    if (isCurrent() && !events.ended) notifyListeners(EVENT_SPEECH_END, sessionEvent(sessionId))
                }

                override fun onPartialResults(partialResults: Bundle?) {
                    if (isCurrent()) emit(sessionId, events.partial(bestTranscript(partialResults)))
                }

                override fun onSegmentResults(segmentResults: Bundle) {
                    if (isCurrent()) emit(sessionId, events.segmentResult(bestTranscript(segmentResults)))
                }

                override fun onResults(results: Bundle?) {
                    if (isCurrent()) emit(sessionId, events.results(bestTranscript(results)))
                }

                override fun onEndOfSegmentedSession() {
                    if (isCurrent()) emit(sessionId, events.endOfSession())
                }

                override fun onError(error: Int) {
                    if (!isCurrent() || events.ended) return
                    Log.e(TAG, "continuous: onError sessionId=$sessionId rawCode=$error rawName=${describeErrorCode(error)} hadReadyForSpeech=$hadReadyForSpeech")
                    if (ContinuousRecognitionPolicy.disablesOnDevice(error, hadReadyForSpeech)) onDeviceFailed = true
                    if (ContinuousRecognitionPolicy.switchesSilently(error, hadReadyForSpeech)) {
                        // Nothing reached Voice Tasbeeh yet: the default recognizer takes over this same session.
                        events.abandon()
                        switchToDefault(sessionId, language)
                        return
                    }
                    emit(sessionId, events.error(error))
                }

                // Keep-alive while the microphone delivers audio — ContinuousRecognitionPolicy.ALIVE_INTERVAL_MS.
                override fun onRmsChanged(rmsdB: Float) {
                    if (!isCurrent() || events.ended) return
                    val now = SystemClock.elapsedRealtime()
                    if (!ContinuousRecognitionPolicy.sendsAlive(now, lastAliveAtMs)) return
                    lastAliveAtMs = now
                    notifyListeners(EVENT_ALIVE, sessionEvent(sessionId))
                }

                override fun onBufferReceived(buffer: ByteArray?) {}

                override fun onEvent(eventType: Int, params: Bundle?) {}
            },
        )

        val intent =
            Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                putExtra(RecognizerIntent.EXTRA_LANGUAGE, onDeviceLanguage)
                putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
                putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, context.packageName)
                putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
                // One session, many phrases: segmented until it has lasted SESSION_LENGTH_MS (or is stopped).
                putExtra(RecognizerIntent.EXTRA_SEGMENTED_SESSION, RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS)
                putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS, ContinuousRecognitionPolicy.SESSION_LENGTH_MS)
            }
        try {
            r.startListening(intent)
        } catch (e: Exception) {
            Log.w(TAG, "continuous: startListening threw (default recognizer used)", e)
            onDeviceFailed = true
            events.abandon()
            switchToDefault(sessionId, language)
        }
    }

    /** The default recognizer takes over [sessionId], after the usual restart spacing. */
    private fun switchToDefault(sessionId: String, language: String) {
        segmentedEvents = null
        pendingStartRunnable?.let { mainHandler.removeCallbacks(it) }
        val runnable = Runnable {
            pendingStartRunnable = null
            if (activeSessionId == sessionId) doCreateAndStart(sessionId, language)
        }
        pendingStartRunnable = runnable
        mainHandler.postDelayed(runnable, MIN_RESTART_INTERVAL_MS)
    }

    private fun emit(sessionId: String, events: List<RecognitionEvent>) {
        for (event in events) {
            when (event) {
                is RecognitionEvent.Result -> notifyListeners(EVENT_RESULT, resultEvent(sessionId, event.text, event.isFinal, event.segment))
                is RecognitionEvent.Error -> notifyListeners(
                    EVENT_ERROR,
                    errorEvent(sessionId, mapErrorCode(event.code), message = "android:${event.code}:${describeErrorCode(event.code)} continuous=true"),
                )
                RecognitionEvent.End -> {
                    cancelStopGrace()
                    notifyListeners(EVENT_SESSION_END, sessionEvent(sessionId))
                }
            }
        }
    }

    /** A stopped continuous session that doesn't end by itself within STOP_GRACE_MS is cut, so a target switch never waits. */
    private fun armStopGrace() {
        val sessionId = activeSessionId ?: return
        val events = segmentedEvents ?: return
        if (events.ended) return
        cancelStopGrace()
        val runnable = Runnable {
            stopGraceRunnable = null
            if (activeSessionId == sessionId && segmentedEvents === events && !events.ended) {
                Log.d(TAG, "continuous: stop grace elapsed sessionId=$sessionId — ending it")
                try { recognizer?.cancel() } catch (_: Exception) {}
                emit(sessionId, events.endOfSession())
            }
        }
        stopGraceRunnable = runnable
        mainHandler.postDelayed(runnable, ContinuousRecognitionPolicy.STOP_GRACE_MS)
    }

    private fun cancelStopGrace() {
        stopGraceRunnable?.let { mainHandler.removeCallbacks(it) }
        stopGraceRunnable = null
    }

    @PluginMethod
    fun abortSession(call: PluginCall) {
        // TEMPORARY DIAGNOSTIC — see pluginInstanceId's own comment above.
        lifecycleLog("abortSession:entry", activeSessionId)
        activity.runOnUiThread {
            // A real, final teardown (feature disabled, idle timeout, or
            // recognizer-health-stall recovery) — NOT an ordinary restart
            // (see resetForRestart, used by doStartSession instead) — so
            // the SpeechRecognizer is fully released here, matching this
            // method's existing contract.
            hardTeardownRecognizer()
        }
        call.resolve()
    }

    // Clears the pending-restart/session-identity bookkeeping ahead of an
    // ORDINARY restart (doStartSession's only caller) — error-driven or a
    // dhikr target switch alike. Deliberately does NOT cancel()/destroy()
    // the SpeechRecognizer object itself: see doCreateAndStart's own
    // comment for why every restart already runs after the previous
    // session has genuinely concluded, making the object safe to reuse
    // there rather than destroy it here only to immediately construct an
    // equivalent replacement.
    private fun resetForRestart() {
        // LIFECYCLE FIX — see doStartSession's own comment above. A
        // scheduled-but-not-yet-fired restart (from the minimum-spacing
        // throttle) must never fire after this — otherwise a stop()/abort()
        // or a newer startSession could be followed by a stale delayed
        // start nothing asked for anymore.
        pendingStartRunnable?.let { mainHandler.removeCallbacks(it) }
        pendingStartRunnable = null
        cancelStopGrace()
        // TEMPORARY DIAGNOSTIC — see pluginInstanceId's own comment above.
        lifecycleLog("resetForRestart:entry", activeSessionId)
        // Invalidated so any callback already queued on this thread from
        // the previous session is rejected by isCurrent() rather than
        // acting on a session nothing cares about anymore — same reasoning
        // as hardTeardownRecognizer's own activeSessionId reset below, just
        // without also destroying the recognizer object.
        activeSessionId = null
    }

    // Full, real teardown — used only when the feature is actually
    // stopping (abortSession/handleOnDestroy), never for an ordinary
    // restart (see resetForRestart, doStartSession's own reset instead).
    private fun hardTeardownRecognizer() {
        pendingStartRunnable?.let { mainHandler.removeCallbacks(it) }
        pendingStartRunnable = null
        cancelStopGrace()
        segmentedEvents = null
        stopBluetoothScoIfRequested()
        val hadRecognizer = recognizer != null
        // TEMPORARY DIAGNOSTIC — see pluginInstanceId's own comment above.
        lifecycleLog("hardTeardownRecognizer:entry", activeSessionId, "hadRecognizer=$hadRecognizer")
        // Invalidated BEFORE cancel()/destroy() so any callback already
        // queued on this thread from the old recognizer is rejected by
        // isCurrent() rather than acting on a session nothing cares about
        // anymore.
        activeSessionId = null
        if (hadRecognizer) {
            lifecycleLog("hardTeardownRecognizer:beforeCancel", null)
            recognizer?.cancel()
            lifecycleLog("hardTeardownRecognizer:beforeDestroy", null)
            recognizer?.destroy()
        }
        recognizer = null
        recognizerOnDevice = false
        if (hadRecognizer) lifecycleLog("hardTeardownRecognizer:afterDestroy", null)
        // Restored only after cancel()/destroy(), and a moment later: the recognition service plays its
        // closing tone on its own as the session ends — restored first (as before), that tone was heard.
        scheduleUnmuteAfterStop()
    }

    override fun handleOnDestroy() {
        // TEMPORARY DIAGNOSTIC — see pluginInstanceId's own comment above.
        // If this ever fires unexpectedly often/early, it would mean the
        // Activity (and thus this plugin instance) is being recreated more
        // often than assumed — worth cross-checking pluginInstanceId
        // against the very next startSession's own instance id.
        lifecycleLog("handleOnDestroy", activeSessionId)
        activity.runOnUiThread { hardTeardownRecognizer() }
        try {
            context.unregisterReceiver(scoStateReceiver)
        } catch (e: Exception) {
            // Never registered, or already unregistered — harmless.
            Log.w(TAG, "bluetoothSco state receiver unregister failed (non-fatal)", e)
        }
        super.handleOnDestroy()
    }

    private fun sessionEvent(sessionId: String): JSObject = JSObject().apply { put("sessionId", sessionId) }

    private fun resultEvent(sessionId: String, text: String, isFinal: Boolean, segment: Int? = null): JSObject =
        JSObject().apply {
            put("sessionId", sessionId)
            put("text", text)
            put("isFinal", isFinal)
            // Continuous sessions only: which phrase of the session this is (the default recognizer sends none).
            if (segment != null) put("segment", segment)
        }

    private fun errorEvent(sessionId: String, code: String, message: String? = null): JSObject =
        JSObject().apply {
            put("sessionId", sessionId)
            put("code", code)
            // TEMPORARY DIAGNOSTIC field — see onError's own comment above.
            // Round-tripped through the spec's own
            // SpeechRecognitionErrorEvent.message field on the JS side;
            // never read by any matching/lifecycle decision.
            if (message != null) put("message", message)
        }

    // TEMPORARY DIAGNOSTIC — see onError's own comment above. Human-readable
    // name for the RAW Android SpeechRecognizer.ERROR_* int, distinct from
    // mapErrorCode's deliberately-lossy Web Speech API vocabulary mapping.
    private fun describeErrorCode(error: Int): String =
        // Int literals rather than SpeechRecognizer.ERROR_* constants for
        // codes 9-15: several were only added in newer SDK levels
        // (ERROR_TOO_MANY_REQUESTS/API 30, ERROR_LANGUAGE_NOT_SUPPORTED &
        // ERROR_LANGUAGE_UNAVAILABLE/API 31, etc.) — literals let this
        // compile and log correctly regardless of compileSdk, and avoid a
        // duplicate-branch clash with ERROR_INSUFFICIENT_PERMISSIONS (9).
        when (error) {
            1 -> "ERROR_NETWORK_TIMEOUT"
            2 -> "ERROR_NETWORK"
            3 -> "ERROR_AUDIO"
            4 -> "ERROR_SERVER"
            5 -> "ERROR_CLIENT"
            6 -> "ERROR_SPEECH_TIMEOUT"
            7 -> "ERROR_NO_MATCH"
            8 -> "ERROR_RECOGNIZER_BUSY"
            9 -> "ERROR_INSUFFICIENT_PERMISSIONS"
            10 -> "ERROR_TOO_MANY_REQUESTS"
            11 -> "ERROR_SERVER_DISCONNECTED"
            12 -> "ERROR_LANGUAGE_NOT_SUPPORTED"
            13 -> "ERROR_LANGUAGE_UNAVAILABLE"
            14 -> "ERROR_CANNOT_CHECK_SUPPORT"
            15 -> "ERROR_CANNOT_LISTEN_TO_DOWNLOAD_EVENTS"
            else -> "UNKNOWN_ERROR"
        }

    private fun bestTranscript(results: Bundle?): String {
        val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
        return matches?.firstOrNull() ?: ""
    }

    // The Web Speech API's error vocabulary — see RecognitionErrors.kt (busy, server and
    // too-many-requests are "busy": retried after a pause, never reported as a permission denial).
    private fun mapErrorCode(error: Int): String = RecognitionErrors.toWebSpeechCode(error)

    companion object {
        // TEMPORARY DIAGNOSTIC tag — `adb logcat -s DitharVoiceRecog`.
        private const val TAG = "DitharVoiceRecog"
        private const val MUTE_PREFS = "dithar_voice_tasbeeh"
        private const val KEY_MUTED_STREAMS = "muted_streams"
        private const val KEY_SYSTEM_LINKED_TO_RINGER = "system_linked_to_ringer"
        // LIFECYCLE FIX — see doStartSession's own comment above. The
        // minimum time that must elapse between two
        // createSpeechRecognizer()+startListening() calls. Confirmed
        // real-device logcat showed ERROR_TOO_MANY_REQUESTS after three
        // sessions started within MILLISECONDS of each other; 500ms is a
        // conservative safety margin above that, small enough to be
        // inaudible/unnoticeable against this feature's existing 15s
        // recognizer-health-stall threshold and 60s inactivity timeout.
        private const val MIN_RESTART_INTERVAL_MS = 500L
        private const val DEFAULT_LANGUAGE = "ar-SA"
        private const val EVENT_SESSION_START = "sessionStart"
        private const val EVENT_SPEECH_START = "speechStart"
        private const val EVENT_SPEECH_END = "speechEnd"
        private const val EVENT_RESULT = "result"
        private const val EVENT_ERROR = "error"
        private const val EVENT_SESSION_END = "sessionEnd"
        private const val EVENT_ALIVE = "alive"
    }
}

