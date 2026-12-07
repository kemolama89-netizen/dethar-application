package com.dithar.app.reminders

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationManagerCompat
import com.dithar.app.NotificationRoutes
import com.dithar.app.audioadhkar.AdhanSuppression
import com.dithar.app.audioadhkar.AudioAdhkarPlaybackService
import com.dithar.app.audioadhkar.AudioAdhkarScheduler
import com.dithar.app.audioadhkar.AudioAdhkarStore
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * One planned time (lib/encouragementReminders.ts): posted once ([key]), only before [until].
 * [quietAt]: when that day's permitted hours end (0 = unknown, an older app) — the quiet lock-screen
 * card is gone by then; the alert ignores it, as before.
 * [periodEnd]: when this time's period (morning, daytime …) ends (0 = unknown, an older app). The card
 * stays on show until then, so a later time whose alarm the phone holds back leaves the last message
 * in place rather than an empty lock screen — never past its period, so never a morning message later.
 */
data class EncouragementSlot(val key: String, val at: Long, val date: String, val period: String, val until: Long, val quietAt: Long = 0L, val periodEnd: Long = 0L)

/**
 * The quiet lock-screen card on show (the default display): which planned time it belongs to, the
 * approved message (by number, so it follows a language change), its title ("morning"/"evening"/
 * "general"), when it goes, and the Adhkar section it is about ("morning:<date>", or "").
 */
data class EncouragementCard(val key: String, val messageId: Int, val title: String, val until: Long, val section: String) {
    fun toJson(): String = JSONObject().put("key", key).put("messageId", messageId).put("title", title).put("until", until).put("section", section).toString()

    companion object {
        fun parse(raw: String?): EncouragementCard? = try {
            if (raw.isNullOrEmpty()) null
            else JSONObject(raw).let { EncouragementCard(it.getString("key"), it.getInt("messageId"), it.getString("title"), it.getLong("until"), it.optString("section", "")) }
        } catch (_: Exception) {
            null
        }
    }
}

/** One approved message (data/encouragementMessages.ts), exactly as approved, in the interface language the app pushed. */
data class EncouragementMessage(val id: Int, val category: String, val text: String, val onlyWithoutWirdToday: Boolean)

/** One section's progress for a day: "done", "partial" or "none". */
data class WirdDay(val morning: String, val evening: String)

/** A queued Audio Adhkar entry the app hasn't taken in yet (AudioAdhkarStore.completions): its section, kind and local day. */
data class QueuedListening(val collection: String, val kind: String, val date: String)

/**
 * What the Encouragement & Dhikr reminders post, and when. Pure (no Android), for unit tests.
 *
 * At a planned time: Morning Adhkar messages in the morning period until the Morning Adhkar are
 * completed — begun but not completed, at most one more (the follow-up); the same for the evening.
 * Daytime and night messages, with the general ones (the Hereafter; hope and consistency), the rest
 * of the day. Never posted during a reading or listening session, the adhan, or right after another
 * DITHAR reminder: then it waits, within its own validity.
 */
object EncouragementPlan {
    /** An alarm a little early still posts what it was set for. */
    const val EARLY_MILLIS = 60_000L
    /** Never posted later than this after its time (the phone was off, the alarm held back). */
    const val STALE_MILLIS = 90 * 60_000L
    /** How long it waits when it may not post now (a session, another reminder just posted). */
    const val WAIT_MILLIS = 10 * 60_000L
    /** Another DITHAR reminder posted within this: wait, so two never arrive together. */
    const val GAP_MILLIS = 10 * 60_000L
    const val POSTED_LIMIT = 200
    const val RECENT_LIMIT = 60
    val GENERAL = listOf("hereafter", "hope")

    /** A card that would be on show for less than this isn't posted (e.g. a time exactly at the end of the permitted hours). */
    const val CARD_MIN_MILLIS = 60_000L
    const val DISPLAY_CARD = "card"
    const val DISPLAY_ALERT = "alert"

    /** The quiet card unless the user chose the alert. */
    fun display(raw: String?): String = if (raw == DISPLAY_ALERT) DISPLAY_ALERT else DISPLAY_CARD

    /**
     * How long this time's message may be shown. The alert: until the next time or its period's end.
     * The card: until its period ends (a newer time replaces it in place before that), and never past
     * the end of the permitted hours.
     */
    fun visibleUntil(slot: EncouragementSlot, card: Boolean): Long {
        if (!card) return slot.until
        val end = if (slot.periodEnd > 0) maxOf(slot.until, slot.periodEnd) else slot.until
        return if (slot.quietAt > 0) minOf(end, slot.quietAt) else end
    }

    /** Still worth deciding on at [now]: the alert within 90 minutes of its time; the card for as long as it may be shown (a late alarm or a reboot still brings it). */
    private fun live(slot: EncouragementSlot, now: Long, card: Boolean): Boolean =
        if (card) now < visibleUntil(slot, true) - CARD_MIN_MILLIS else now < slot.until && now - slot.at <= STALE_MILLIS

    /** The card to bring back (after a reboot, or to refresh its text): on, the card display, still valid, and not swiped away. */
    fun restores(card: EncouragementCard?, now: Long, enabled: Boolean, display: String, dismissedKey: String): Boolean =
        enabled && display == DISPLAY_CARD && card != null && card.until - now >= CARD_MIN_MILLIS && card.key != dismissedKey

    /** The Adhkar a card is about were just completed: a general message in its place (never message 56: a wird was completed). */
    fun generalReplacement(messages: List<EncouragementMessage>, recent: List<Int>): EncouragementMessage? =
        pick(messages.filter { it.category in GENERAL && !it.onlyWithoutWirdToday }, recent)

    /** Today's progress for [section] on [date]: what the app recorded, joined with what the background player still holds. */
    fun progress(section: String, date: String, appDate: String, app: WirdDay, queue: List<QueuedListening>): String {
        val fromApp = if (appDate == date) (if (section == "morning") app.morning else app.evening) else "none"
        if (fromApp == "done") return "done"
        val mine = queue.filter { it.collection == section && it.date == date }
        if (mine.any { it.kind == "session" }) return "done"
        if (fromApp == "partial" || mine.isNotEmpty()) return "partial"
        return "none"
    }

    /** The newest due slot (to decide on) and every due key that is past (done without posting). */
    data class Due(val slot: EncouragementSlot?, val expired: Set<String>)

    fun due(slots: List<EncouragementSlot>, now: Long, posted: Set<String>, card: Boolean = false): Due {
        val pending = slots.filter { it.key !in posted && it.at <= now + EARLY_MILLIS }
        val live = pending.filter { live(it, now, card) }
        val newest = live.maxByOrNull { it.at }
        val expired = pending.filter { it != newest }.map { it.key }.toSet()
        return Due(newest, expired)
    }

    /**
     * Without "Alarms & reminders" the alarm is inexact, and Android may deliver it up to about 75% of
     * its lead time late (hours, for a time armed the evening before). Then the alarm is set for
     * halfway to [at] instead — even delivered late it arrives before [at] — and re-armed from there,
     * until [at] is at most this far ahead: then at most ~15 minutes late.
     */
    const val INEXACT_STEP_MILLIS = 20 * 60_000L

    /** When to set the alarm for a time [at]: [at] itself when exact or near; otherwise halfway there (see [INEXACT_STEP_MILLIS]). */
    fun wakeAt(at: Long, now: Long, exact: Boolean): Long =
        if (exact || at - now <= INEXACT_STEP_MILLIS) at else now + (at - now) / 2

    /** When to look again: the next planned time, or the end of a wait when a slot is still pending. */
    fun next(slots: List<EncouragementSlot>, now: Long, posted: Set<String>, waitUntil: Long, card: Boolean = false): Long? {
        val upcoming = slots.filter { it.key !in posted && it.at > now + EARLY_MILLIS }.minOfOrNull { it.at }
        // A slot still due (after a wait, a reboot or a late sync): at the wait's end, or now.
        val pending = if (due(slots, now, posted, card).slot != null) maxOf(waitUntil, now) else null
        return listOfNotNull(upcoming, pending).minOrNull()
    }

    sealed class Decision {
        /** Post [message]; [title] is "morning", "evening" or "general"; [followUp] marks that section's one follow-up as used. */
        data class Post(val message: EncouragementMessage, val title: String, val followUp: String?) : Decision()
        /** Not now: look again at [at] (still within the slot's validity). */
        data class Wait(val at: Long) : Decision()
        /** Not at all: this slot is done. */
        object Skip : Decision()
    }

    data class Inputs(
        val now: Long,
        val notificationsAllowed: Boolean,
        val readingUntil: Long,
        val listening: Boolean,
        val adhanUntil: Long?,
        val lastOtherReminder: Long,
        val appDate: String,
        val app: WirdDay,
        val queue: List<QueuedListening>,
        val followUpsUsed: Set<String>,
        val recent: List<Int>,
    )

    fun decide(slot: EncouragementSlot, messages: List<EncouragementMessage>, i: Inputs, card: Boolean = false): Decision {
        if (!i.notificationsAllowed) return Decision.Skip
        val limit = if (card) visibleUntil(slot, true) - CARD_MIN_MILLIS else minOf(slot.until, slot.at + STALE_MILLIS)
        val waitFor = listOfNotNull(
            if (i.readingUntil > i.now || i.listening) i.now + WAIT_MILLIS else null,
            i.adhanUntil?.takeIf { it > i.now },
            if (i.lastOtherReminder in (i.now - GAP_MILLIS)..i.now) i.lastOtherReminder + GAP_MILLIS else null,
        ).maxOrNull()
        if (waitFor != null) return if (waitFor < limit) Decision.Wait(waitFor) else Decision.Skip

        val section = when (slot.period) { "morning" -> "morning"; "evening" -> "evening"; else -> null }
        val morning = progress("morning", slot.date, i.appDate, i.app, i.queue)
        val evening = progress("evening", slot.date, i.appDate, i.app, i.queue)
        val wirdToday = morning == "done" || evening == "done"
        var title = "general"
        var followUp: String? = null
        val categories: List<String> = if (section != null) {
            val state = if (section == "morning") morning else evening
            val followKey = "$section:${slot.date}"
            when {
                state == "none" -> listOf(section).also { title = section }
                state == "partial" && followKey !in i.followUpsUsed -> listOf(section).also { title = section; followUp = followKey }
                else -> GENERAL
            }
        } else when (slot.period) {
            "daytime" -> listOf("daytime") + GENERAL
            "night" -> listOf("night") + GENERAL
            else -> GENERAL
        }
        val pool = messages.filter { it.category in categories && !(it.onlyWithoutWirdToday && wirdToday) }
        val message = pick(pool, i.recent) ?: return Decision.Skip
        return Decision.Post(message, title, followUp)
    }

    /** The least recently shown: never shown first (by number), else the one shown longest ago. */
    fun pick(pool: List<EncouragementMessage>, recent: List<Int>): EncouragementMessage? {
        if (pool.isEmpty()) return null
        val sorted = pool.sortedBy { it.id }
        sorted.firstOrNull { it.id !in recent }?.let { return it }
        return sorted.minByOrNull { recent.lastIndexOf(it.id) }
    }

    fun remember(list: List<Int>, id: Int): List<Int> = (list.filter { it != id } + id).takeLast(RECENT_LIMIT)

    fun rememberKeys(posted: List<String>, done: Set<String>): List<String> = (posted.filter { it !in done } + done.sorted()).takeLast(POSTED_LIMIT)

    fun parseSlots(array: JSONArray?): List<EncouragementSlot> = parse(array) { o ->
        EncouragementSlot(o.getString("key").takeIf { it.isNotBlank() } ?: error("key"), o.getLong("at"), o.getString("date"), o.getString("period"), o.getLong("until"), o.optLong("quietAt", 0L), o.optLong("periodEnd", 0L))
    }

    fun parseMessages(array: JSONArray?): List<EncouragementMessage> = parse(array) { o ->
        EncouragementMessage(o.getInt("id"), o.getString("category"), o.optString("text").takeIf { it.isNotBlank() } ?: error("text"), o.optBoolean("onlyWithoutWirdToday", false))
    }

    private fun <T> parse(array: JSONArray?, read: (JSONObject) -> T): List<T> {
        if (array == null) return emptyList()
        return (0 until array.length()).mapNotNull { i -> try { read(array.getJSONObject(i)) } catch (_: Exception) { null } }
    }
}

class EncouragementStore(context: Context) {
    private val prefs = context.applicationContext.getSharedPreferences("dithar_encouragement", Context.MODE_PRIVATE)

    var enabled: Boolean
        get() = prefs.getBoolean("enabled", false)
        set(v) { prefs.edit().putBoolean("enabled", v).commit() }
    var language: String
        get() = if (prefs.getString("language", "ar") == "en") "en" else "ar"
        set(v) { prefs.edit().putString("language", v).commit() }
    var slotsJson: String
        get() = prefs.getString("slots", "[]") ?: "[]"
        set(v) { prefs.edit().putString("slots", v).commit() }
    var messagesJson: String
        get() = prefs.getString("messages", "[]") ?: "[]"
        set(v) { prefs.edit().putString("messages", v).commit() }
    var titlesJson: String
        get() = prefs.getString("titles", "{}") ?: "{}"
        set(v) { prefs.edit().putString("titles", v).commit() }
    var appDate: String
        get() = prefs.getString("app_date", "") ?: ""
        set(v) { prefs.edit().putString("app_date", v).commit() }
    var appProgress: WirdDay
        get() = WirdDay(prefs.getString("app_morning", "none") ?: "none", prefs.getString("app_evening", "none") ?: "none")
        set(v) { prefs.edit().putString("app_morning", v.morning).putString("app_evening", v.evening).commit() }
    var posted: List<String>
        get() = list("posted")
        set(v) { prefs.edit().putString("posted", JSONArray(v).toString()).commit() }
    var recent: List<Int>
        get() = list("recent").mapNotNull { it.toIntOrNull() }
        set(v) { prefs.edit().putString("recent", JSONArray(v.map { it.toString() }).toString()).commit() }
    var followUpsUsed: List<String>
        get() = list("follow_ups")
        set(v) { prefs.edit().putString("follow_ups", JSONArray(v.takeLast(40)).toString()).commit() }
    var readingUntil: Long
        get() = prefs.getLong("reading_until", 0L)
        set(v) { prefs.edit().putLong("reading_until", v).commit() }
    var waitUntil: Long
        get() = prefs.getLong("wait_until", 0L)
        set(v) { prefs.edit().putLong("wait_until", v).commit() }
    /** "card" (the quiet lock-screen card, the default) or "alert" (a notification at each time). */
    var display: String
        get() = EncouragementPlan.display(prefs.getString("display", null))
        set(v) { prefs.edit().putString("display", EncouragementPlan.display(v)).commit() }
    var card: EncouragementCard?
        get() = EncouragementCard.parse(prefs.getString("card", null))
        set(v) { prefs.edit().putString("card", v?.toJson()).commit() }
    /** The planned time whose card the user swiped away: not brought back; the next time's card shows again. */
    var cardDismissedKey: String
        get() = prefs.getString("card_dismissed", "") ?: ""
        set(v) { prefs.edit().putString("card_dismissed", v).commit() }
    /** The section ("morning"/"evening") and day of the Adhkar message on screen now, to withdraw it once completed. */
    var shown: String
        get() = prefs.getString("shown", "") ?: ""
        set(v) { prefs.edit().putString("shown", v).commit() }

    val slots: List<EncouragementSlot> get() = EncouragementPlan.parseSlots(try { JSONArray(slotsJson) } catch (_: Exception) { null })
    val messages: List<EncouragementMessage> get() = EncouragementPlan.parseMessages(try { JSONArray(messagesJson) } catch (_: Exception) { null })

    private fun list(key: String): List<String> = try {
        val a = JSONArray(prefs.getString(key, "[]")); (0 until a.length()).map { a.getString(it) }
    } catch (_: Exception) {
        emptyList()
    }
}

/**
 * The alarm behind the Encouragement & Dhikr reminders: one fixed alarm (re-arming replaces it, so
 * two are never armed), exact when "Alarms & reminders" is allowed. Each planned time posts at most
 * once — its key is remembered before posting, so a restart, a reboot or a repeated alarm can't
 * post it twice — into one notification id (a new one replaces the last, never stacks).
 *
 * Two displays (the user's choice, lib/encouragementReminders.ts):
 *  - "card" (the default): ONE quiet ongoing notification that may show on the lock screen, its text
 *    renewed at each planned time. No sound, no vibration, no light, no pop-up and no screen wake:
 *    its channel has none, it alerts only once, and it sits in a group whose children never alert
 *    (GROUP_ALERT_SUMMARY, no summary posted) — Android then neither shows it as a pop-up nor
 *    pulses the screen for it. It leaves by itself when its time is over or the permitted hours end
 *    (setTimeoutAfter: even if a phone holds the alarm back), comes back after a reboot with the same
 *    message ([restoreCard]), and once swiped away stays away until the next planned time.
 *  - "alert": a notification at each planned time, as before.
 * Each has its own id and channel; only the chosen one is ever on show. Independent of the next-prayer
 * countdown and the adhan (their own ids and channels).
 */
object EncouragementScheduler {
    private const val REQ_ALARM = 7406
    private const val REQ_CARD_DISMISS = 7407
    private const val NOTIFICATION_ID = 7440
    private const val CARD_NOTIFICATION_ID = 7441
    const val ACTION = "com.dithar.app.reminders.ENCOURAGEMENT"
    const val ACTION_CARD_DISMISSED = "com.dithar.app.reminders.ENCOURAGEMENT_CARD_DISMISSED"
    const val EXTRA_KEY = "key"
    private const val CHANNEL = "dithar_encouragement"
    private const val CARD_CHANNEL = "dithar_encouragement_card"
    private const val CARD_GROUP = "dithar_encouragement_card"

    private fun alarmIntent(context: Context): PendingIntent = PendingIntent.getBroadcast(
        context, REQ_ALARM, Intent(context, RemindersReceiver::class.java).setAction(ACTION),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )

    /** Stores what the app pushed (lib/encouragementReminders.ts) and re-arms. Returns the next time, or null. */
    fun replace(context: Context, payload: JSONObject, now: Long = System.currentTimeMillis()): Long? {
        val store = EncouragementStore(context)
        store.enabled = payload.optBoolean("enabled", false)
        store.display = EncouragementPlan.display(payload.optString("display", EncouragementPlan.DISPLAY_CARD))
        store.language = payload.optString("language", "ar")
        store.messagesJson = (payload.optJSONArray("messages") ?: JSONArray()).toString()
        store.slotsJson = (payload.optJSONArray("slots") ?: JSONArray()).toString()
        store.titlesJson = (payload.optJSONObject("titles") ?: JSONObject()).toString()
        payload.optJSONObject("progress")?.let { p ->
            store.appDate = p.optString("date", "")
            store.appProgress = WirdDay(p.optString("morning", "none"), p.optString("evening", "none"))
        }
        val manager = context.getSystemService(NotificationManager::class.java)
        if (store.enabled) createChannels(context, store.language == "en")
        // Only the chosen display is ever on show (and nothing when off).
        if (!store.enabled || store.display != EncouragementPlan.DISPLAY_ALERT) manager.cancel(NOTIFICATION_ID)
        if (!store.enabled || store.display != EncouragementPlan.DISPLAY_CARD) {
            manager.cancel(CARD_NOTIFICATION_ID)
            store.card = null
        }
        EncouragementTrace.log(context, "sync", "enabled=${store.enabled} display=${store.display} language=${store.language} slots=${store.slots.size} messages=${store.messages.size} progress=${store.appDate}:${store.appProgress}")
        withdrawIfCompleted(context, store, now)
        // The card on show follows a language change (same message, now in the chosen language). Never brought back here.
        refreshCard(context, store, now, restoreIfMissing = false)
        // A time already due is decided now, while DITHAR is surely running — an alarm set for "now"
        // as the app closes can be held by the phone (HONOR "App launch") until it is opened again.
        return catchUp(context, "sync", now) ?: arm(context, now)
    }

    /**
     * Whenever DITHAR runs for any reason (opened or closed, a reboot, another of its reminder alarms),
     * a planned time that is due and still valid is decided at once instead of waiting for its own
     * alarm, which a phone may hold back. Same rules as the alarm: posted once, never during a session
     * or an adhan, never right after another reminder. Returns the next alarm, or null when nothing was due.
     */
    fun catchUp(context: Context, source: String, now: Long = System.currentTimeMillis()): Long? {
        val store = EncouragementStore(context)
        if (!store.enabled) return null
        val card = store.display == EncouragementPlan.DISPLAY_CARD
        if (EncouragementPlan.due(store.slots, now, store.posted.toSet(), card).slot == null) return null
        return deliver(context, now, source)
    }

    /** After a reboot, an app update or a time change (RemindersRescheduleReceiver): the card that was on show, with the same message. */
    fun restoreCard(context: Context, now: Long = System.currentTimeMillis()) {
        refreshCard(context, EncouragementStore(context), now, restoreIfMissing = true)
    }

    /** The user swiped the card away: it stays away for this planned time. */
    fun onCardDismissed(context: Context, key: String?) {
        if (!key.isNullOrEmpty()) EncouragementStore(context).cardDismissedKey = key
        EncouragementTrace.log(context, "card", "swiped away: $key")
    }

    fun setReading(context: Context, until: Long) {
        EncouragementStore(context).readingUntil = until
    }

    fun arm(context: Context, now: Long = System.currentTimeMillis()): Long? {
        val store = EncouragementStore(context)
        val alarm = context.getSystemService(AlarmManager::class.java)
        val p = alarmIntent(context)
        val card = store.display == EncouragementPlan.DISPLAY_CARD
        val at = if (store.enabled) EncouragementPlan.next(store.slots, now, store.posted.toSet(), store.waitUntil, card) else null
        if (at == null) {
            alarm.cancel(p)
            EncouragementTrace.log(context, "arm", "cancelled (enabled=${store.enabled} slots=${store.slots.size})")
            return null
        }
        val exact = AudioAdhkarScheduler.canScheduleExact(context)
        // Inexact: a step towards [at], re-armed when it fires (deliver finds nothing due yet and arms again).
        val wake = EncouragementPlan.wakeAt(at, now, exact)
        if (exact) alarm.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, wake, p)
        else alarm.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, wake, p)
        EncouragementTrace.log(context, "arm", "${if (exact) "exact" else "inexact"} at ${EncouragementTrace.time(at)}${if (wake != at) " (step ${EncouragementTrace.time(wake)})" else ""} waitUntil=${store.waitUntil}")
        return at
    }

    /**
     * The alarm fired ([source] "alarm") or DITHAR is running anyway (a catch-up): decide on the newest
     * due time, post or wait, remember, arm the next. One at a time (the alarm and a sync may meet).
     * Returns the next alarm.
     */
    @Synchronized
    fun deliver(context: Context, now: Long = System.currentTimeMillis(), source: String = "alarm"): Long? {
        val store = EncouragementStore(context)
        if (!store.enabled) {
            EncouragementTrace.log(context, source, "off")
            return arm(context, now)
        }
        val card = store.display == EncouragementPlan.DISPLAY_CARD
        val due = EncouragementPlan.due(store.slots, now, store.posted.toSet(), card)
        if (due.expired.isNotEmpty()) store.posted = EncouragementPlan.rememberKeys(store.posted, due.expired)
        val slot = due.slot
        EncouragementTrace.log(context, source, "due=${slot?.key ?: "none"} expired=${due.expired.sorted()} ${EncouragementTrace.state(context)}")
        if (slot == null) {
            store.waitUntil = 0L
            return arm(context, now)
        }
        val audio = AudioAdhkarStore(context)
        val windows = audio.adhanWindows
        val inputs = EncouragementPlan.Inputs(
            now = now,
            notificationsAllowed = NotificationManagerCompat.from(context).areNotificationsEnabled(),
            readingUntil = store.readingUntil,
            listening = AudioAdhkarPlaybackService.isSessionActive || AudioAdhkarPlaybackService.isAdhanPlaying,
            adhanUntil = if (AdhanSuppression.isSuppressed(now, windows)) AdhanSuppression.clearAt(now, windows) else null,
            lastOtherReminder = ReminderStore(context).lastFired,
            appDate = store.appDate,
            app = store.appProgress,
            queue = queued(audio),
            followUpsUsed = store.followUpsUsed.toSet(),
            recent = store.recent,
        )
        val d = EncouragementPlan.decide(slot, store.messages, inputs, card)
        EncouragementTrace.log(
            context, "decide",
            "${slot.key} -> ${when (d) { is EncouragementPlan.Decision.Post -> "post #${d.message.id} (${d.title})"; is EncouragementPlan.Decision.Wait -> "wait until ${EncouragementTrace.time(d.at)}"; else -> "skip" }}" +
                " notificationsAllowed=${inputs.notificationsAllowed} reading=${inputs.readingUntil > now} listening=${inputs.listening}" +
                " adhanUntil=${inputs.adhanUntil} lastOtherReminderAgo=${(now - inputs.lastOtherReminder) / 1000}s messages=${store.messages.size}",
        )
        when (d) {
            is EncouragementPlan.Decision.Wait -> store.waitUntil = d.at
            EncouragementPlan.Decision.Skip -> {
                store.posted = EncouragementPlan.rememberKeys(store.posted, setOf(slot.key))
                store.waitUntil = 0L
            }
            is EncouragementPlan.Decision.Post -> {
                // Remembered before posting: a crash mid-way can't post it twice.
                store.posted = EncouragementPlan.rememberKeys(store.posted, setOf(slot.key))
                store.waitUntil = 0L
                store.recent = EncouragementPlan.remember(store.recent, d.message.id)
                d.followUp?.let { store.followUpsUsed = store.followUpsUsed + it }
                store.shown = if (d.title == "general") "" else "${d.title}:${slot.date}"
                if (card) {
                    store.card = EncouragementCard(slot.key, d.message.id, d.title, EncouragementPlan.visibleUntil(slot, true), store.shown)
                    store.cardDismissedKey = ""
                    refreshCard(context, store, now, restoreIfMissing = true)
                } else {
                    post(context, store, d, slot, now)
                }
            }
        }
        return arm(context, now)
    }

    /**
     * The Adhkar a shown message is about were just completed: the alert is withdrawn at once; the
     * card keeps its place with a general message instead (never a morning message once they're done).
     */
    private fun withdrawIfCompleted(context: Context, store: EncouragementStore, now: Long) {
        val shown = store.shown.split(":")
        if (shown.size != 2) return
        val (section, date) = shown
        if (EncouragementPlan.progress(section, date, store.appDate, store.appProgress, queued(AudioAdhkarStore(context))) != "done") return
        store.shown = ""
        context.getSystemService(NotificationManager::class.java).cancel(NOTIFICATION_ID)
        val card = store.card ?: return
        if (card.section != "$section:$date") return
        val general = EncouragementPlan.generalReplacement(store.messages, store.recent)
        if (general == null) {
            context.getSystemService(NotificationManager::class.java).cancel(CARD_NOTIFICATION_ID)
            store.card = null
            return
        }
        store.recent = EncouragementPlan.remember(store.recent, general.id)
        store.card = card.copy(messageId = general.id, title = "general", section = "")
    }

    /**
     * Shows the stored card again or updates it in place (one id: never a second one). [restoreIfMissing]:
     * also when it isn't on show (a new time, a reboot); otherwise only an update of the one on show,
     * so a swiped-away card is never brought back by a sync. Gone when no longer valid.
     */
    private fun refreshCard(context: Context, store: EncouragementStore, now: Long, restoreIfMissing: Boolean) {
        val manager = context.getSystemService(NotificationManager::class.java)
        val card = store.card
        if (!EncouragementPlan.restores(card, now, store.enabled, store.display, store.cardDismissedKey)) {
            if (card != null && card.until - now < EncouragementPlan.CARD_MIN_MILLIS) {
                manager.cancel(CARD_NOTIFICATION_ID)
                store.card = null
            }
            return
        }
        val showing = try { manager.activeNotifications.any { it.id == CARD_NOTIFICATION_ID } } catch (_: Exception) { false }
        if (showing || restoreIfMissing) postCard(context, manager, store, card!!, now)
    }

    private fun queued(audio: AudioAdhkarStore): List<QueuedListening> {
        val day = SimpleDateFormat("yyyy-MM-dd", Locale.US)
        return audio.completions().mapNotNull { o ->
            val collection = o.optString("collection")
            if (collection != "morning" && collection != "evening") return@mapNotNull null
            val at = o.optLong("at", 0L).takeIf { it > 0 } ?: return@mapNotNull null
            QueuedListening(collection, o.optString("kind", "repetition"), day.format(Date(at)))
        }
    }

    private fun postCard(context: Context, manager: NotificationManager, store: EncouragementStore, card: EncouragementCard, now: Long) {
        val message = store.messages.firstOrNull { it.id == card.messageId }
            ?: return EncouragementTrace.log(context, "card", "not posted: message #${card.messageId} missing (messages=${store.messages.size})")
        createCardChannel(manager, store.language == "en")
        val titles = try { JSONObject(store.titlesJson) } catch (_: Exception) { JSONObject() }
        val title = titles.optString(card.title).ifEmpty { "DITHAR" }
        @Suppress("DEPRECATION")
        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(context, CARD_CHANNEL) else Notification.Builder(context).setPriority(Notification.PRIORITY_DEFAULT).setSound(null).setVibrate(null)
        builder
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle(title)
            .setContentText(message.text)
            .setStyle(Notification.BigTextStyle().bigText(message.text))
            .setContentIntent(NotificationRoutes.openIntent(context, NotificationRoutes.PRAYER))
            .setDeleteIntent(cardDismissIntent(context, card.key))
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setShowWhen(false)
            .setLocalOnly(true)
            .setCategory(Notification.CATEGORY_STATUS)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            // A group child with GROUP_ALERT_SUMMARY and no summary never alerts: no pop-up, no screen pulse.
            .setGroup(CARD_GROUP)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            builder.setGroupAlertBehavior(Notification.GROUP_ALERT_SUMMARY)
            // Gone when its time is over or the permitted hours end, even if the next alarm is held back.
            builder.setTimeoutAfter((card.until - now).coerceAtLeast(EncouragementPlan.CARD_MIN_MILLIS))
        }
        try {
            manager.notify(CARD_NOTIFICATION_ID, builder.build())
            EncouragementTrace.log(context, "card", "posted ${card.key} #${card.messageId} until ${EncouragementTrace.time(card.until)} active=${isActive(manager, CARD_NOTIFICATION_ID)} ${EncouragementTrace.channel(manager, CARD_CHANNEL)}")
        } catch (e: SecurityException) {
            // Notifications not allowed (Android 13+): nothing is posted.
            EncouragementTrace.log(context, "card", "not posted: ${e.javaClass.simpleName} ${e.message}")
        }
    }

    /**
     * Both channels, as soon as the reminders are on: they then show in the phone's notification
     * settings (HONOR lists a channel only once it exists) before the first message. Re-creating an
     * existing channel only renames it (the interface language); what the user set there is kept.
     */
    fun createChannels(context: Context, en: Boolean) {
        val manager = context.getSystemService(NotificationManager::class.java)
        createCardChannel(manager, en)
        createAlertChannel(manager, en)
        EncouragementTrace.log(context, "channels", "${EncouragementTrace.channel(manager, CARD_CHANNEL)} ${EncouragementTrace.channel(manager, CHANNEL)}")
    }

    private fun createCardChannel(manager: NotificationManager, en: Boolean) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val channel = NotificationChannel(CARD_CHANNEL, if (en) "Lock-screen reminder card" else "بطاقة التذكير على شاشة القفل", NotificationManager.IMPORTANCE_DEFAULT).apply {
            description = if (en) "A quiet card with a reminder to remember Allah, renewed through the day" else "بطاقة هادئة تذكّر بذكر الله وتتجدد خلال اليوم"
            // Default importance so it may show on the lock screen (phones may hide "silent" ones there);
            // with no sound, vibration or light it never alerts, and its group keeps it from popping up.
            setSound(null, null)
            enableVibration(false)
            vibrationPattern = null
            enableLights(false)
            setShowBadge(false)
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        }
        manager.createNotificationChannel(channel)
    }

    private fun createAlertChannel(manager: NotificationManager, en: Boolean) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        manager.createNotificationChannel(NotificationChannel(CHANNEL, if (en) "Encouragement & Dhikr reminders" else "تذكيرات التشجيع والذكر", NotificationManager.IMPORTANCE_DEFAULT))
    }

    private fun isActive(manager: NotificationManager, id: Int): Boolean? = try { manager.activeNotifications.any { it.id == id } } catch (_: Exception) { null }

    private fun cardDismissIntent(context: Context, key: String): PendingIntent = PendingIntent.getBroadcast(
        context, REQ_CARD_DISMISS, Intent(context, RemindersReceiver::class.java).setAction(ACTION_CARD_DISMISSED).putExtra(EXTRA_KEY, key),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )

    private fun post(context: Context, store: EncouragementStore, d: EncouragementPlan.Decision.Post, slot: EncouragementSlot, now: Long) {
        val manager = context.getSystemService(NotificationManager::class.java)
        createAlertChannel(manager, store.language == "en")
        val titles = try { JSONObject(store.titlesJson) } catch (_: Exception) { JSONObject() }
        val title = titles.optString(d.title).ifEmpty { "DITHAR" }
        @Suppress("DEPRECATION")
        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(context, CHANNEL) else Notification.Builder(context)
        builder
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle(title)
            .setContentText(d.message.text)
            .setStyle(Notification.BigTextStyle().bigText(d.message.text))
            .setContentIntent(NotificationRoutes.openIntent(context, NotificationRoutes.PRAYER))
            .setAutoCancel(true)
            .setOnlyAlertOnce(true)
            // Shown in full on the lock screen too, as the card is (the phone's own settings still decide).
            .setVisibility(Notification.VISIBILITY_PUBLIC)
        // Gone when its time is over (its period ended, or the next time came): never a morning message in the evening.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) builder.setTimeoutAfter((slot.until - now).coerceAtLeast(60_000L))
        try {
            manager.notify(NOTIFICATION_ID, builder.build())
            EncouragementTrace.log(context, "alert", "posted ${slot.key} #${d.message.id} active=${isActive(manager, NOTIFICATION_ID)} ${EncouragementTrace.channel(manager, CHANNEL)}")
        } catch (e: SecurityException) {
            // Notifications not allowed (Android 13+): nothing is posted.
            EncouragementTrace.log(context, "alert", "not posted: ${e.javaClass.simpleName} ${e.message}")
        }
    }
}
