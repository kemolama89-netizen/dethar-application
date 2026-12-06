package com.dithar.app.reminders

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/** The quiet lock-screen card (EncouragementScheduler.kt, the default display) and what it shares with the alert. */
class EncouragementCardTest {
    private val day = "2026-11-29"
    private val t0 = 1_800_000_000_000L
    private val min = 60_000L
    private val hour = 3_600_000L

    private val messages = listOf("morning", "daytime", "evening", "night", "hereafter", "hope").flatMapIndexed { i, c ->
        listOf(EncouragementMessage(i * 10 + 1, c, "$c-1", false), EncouragementMessage(i * 10 + 2, c, "$c-2", c == "hope"))
    }

    private fun slot(period: String, at: Long = t0, until: Long = at + 3 * hour, quietAt: Long = 0L, key: String = "enc:$day:$period:$at") =
        EncouragementSlot(key, at, day, period, until, quietAt)

    private fun inputs(now: Long = t0, app: WirdDay = WirdDay("none", "none"), adhanUntil: Long? = null, readingUntil: Long = 0L, recent: List<Int> = emptyList()) =
        EncouragementPlan.Inputs(now, true, readingUntil, false, adhanUntil, 0L, day, app, emptyList(), emptySet(), recent)

    // ---- the display ----

    @Test
    fun theQuietCardIsTheDefaultAndTheAlertOnlyWhenChosen() {
        assertEquals("card", EncouragementPlan.display(null))
        assertEquals("card", EncouragementPlan.display(""))
        assertEquals("card", EncouragementPlan.display("anything"))
        assertEquals("alert", EncouragementPlan.display("alert"))
    }

    // ---- quiet hours ----

    @Test
    fun theCardLeavesWhenThePermittedHoursEnd() {
        val s = slot("night", at = t0, until = t0 + 3 * hour, quietAt = t0 + hour)
        assertEquals(t0 + hour, EncouragementPlan.visibleUntil(s, card = true))
        // The alert keeps its own validity, as before.
        assertEquals(t0 + 3 * hour, EncouragementPlan.visibleUntil(s, card = false))
        // An older app that sends no end of hours: the slot's own validity.
        assertEquals(t0 + 3 * hour, EncouragementPlan.visibleUntil(slot("night", quietAt = 0L), card = true))
    }

    @Test
    fun aTimeExactlyAtTheEndOfThePermittedHoursShowsNoCard() {
        val last = slot("night", at = t0, until = t0 + 2 * hour, quietAt = t0)
        assertNull(EncouragementPlan.due(listOf(last), t0, emptySet(), card = true).slot)
        assertTrue(last.key in EncouragementPlan.due(listOf(last), t0, emptySet(), card = true).expired)
        // The alert still posts at that time, as before.
        assertNotNull(EncouragementPlan.due(listOf(last), t0, emptySet(), card = false).slot)
    }

    @Test
    fun afterTheHoursEndNothingIsDueUntilTheNextDaysFirstTime() {
        val evening = slot("night", at = t0, until = t0 + 3 * hour, quietAt = t0 + hour)
        val tomorrow = slot("morning", at = t0 + 10 * hour, until = t0 + 13 * hour, quietAt = t0 + 25 * hour)
        val night = t0 + 2 * hour
        assertNull(EncouragementPlan.due(listOf(evening, tomorrow), night, setOf(evening.key), card = true).slot)
        assertEquals(t0 + 10 * hour, EncouragementPlan.next(listOf(evening, tomorrow), night, setOf(evening.key), 0L, card = true))
    }

    // ---- updates while the app is closed: a late alarm or a reboot ----

    @Test
    fun aLateAlarmStillBringsTheCardForAsLongAsItsTimeLasts() {
        val s = slot("daytime", at = t0, until = t0 + 3 * hour, quietAt = t0 + 10 * hour)
        val twoHoursLate = t0 + 2 * hour
        assertEquals(s, EncouragementPlan.due(listOf(s), twoHoursLate, emptySet(), card = true).slot)
        // The alert would not post this late (90 minutes), as before.
        assertNull(EncouragementPlan.due(listOf(s), twoHoursLate, emptySet(), card = false).slot)
    }

    @Test
    fun onlyTheNewestTimeIsShownAndOlderOnesAreDoneWithoutPosting() {
        val a = slot("daytime", at = t0, until = t0 + 2 * hour, quietAt = t0 + 10 * hour, key = "a")
        val b = slot("daytime", at = t0 + 2 * hour, until = t0 + 4 * hour, quietAt = t0 + 10 * hour, key = "b")
        val due = EncouragementPlan.due(listOf(a, b), t0 + 2 * hour + min, emptySet(), card = true)
        assertEquals("b", due.slot?.key)
        assertEquals(setOf("a"), due.expired)
        // Once posted, a time is never decided again (no second card after a restart or a repeated alarm).
        assertNull(EncouragementPlan.due(listOf(a, b), t0 + 2 * hour + min, setOf("a", "b"), card = true).slot)
    }

    // ---- prayer coordination ----

    @Test
    fun theCardWaitsForTheAdhanAndAReadingSessionWithinItsOwnTime() {
        val s = slot("daytime", at = t0, until = t0 + 3 * hour, quietAt = t0 + 10 * hour)
        val adhan = EncouragementPlan.decide(s, messages, inputs(adhanUntil = t0 + 5 * min), card = true)
        assertEquals(EncouragementPlan.Decision.Wait(t0 + 5 * min), adhan)
        // A wait beyond 90 minutes is still fine for the card (it is valid for three hours here)…
        val longWait = EncouragementPlan.decide(s, messages, inputs(adhanUntil = t0 + 2 * hour), card = true)
        assertEquals(EncouragementPlan.Decision.Wait(t0 + 2 * hour), longWait)
        // …but never past the end of its own time.
        assertEquals(EncouragementPlan.Decision.Skip, EncouragementPlan.decide(s, messages, inputs(adhanUntil = t0 + 3 * hour), card = true))
        assertTrue(EncouragementPlan.decide(s, messages, inputs(readingUntil = t0 + 2 * min), card = true) is EncouragementPlan.Decision.Wait)
    }

    // ---- morning / evening completion ----

    @Test
    fun theSameCompletionRulesChooseTheCardsMessage() {
        val morning = slot("morning", quietAt = t0 + 10 * hour)
        val notDone = EncouragementPlan.decide(morning, messages, inputs(), card = true) as EncouragementPlan.Decision.Post
        assertEquals("morning", notDone.message.category)
        val done = EncouragementPlan.decide(morning, messages, inputs(app = WirdDay("done", "none")), card = true) as EncouragementPlan.Decision.Post
        assertTrue(done.message.category in EncouragementPlan.GENERAL)
        assertEquals("general", done.title)
        val evening = EncouragementPlan.decide(slot("evening", quietAt = t0 + 10 * hour), messages, inputs(app = WirdDay("none", "done")), card = true) as EncouragementPlan.Decision.Post
        assertTrue(evening.message.category in EncouragementPlan.GENERAL)
    }

    @Test
    fun completingTheAdhkarSwapsTheCardToAGeneralMessage() {
        val replacement = EncouragementPlan.generalReplacement(messages, recent = emptyList())!!
        assertTrue(replacement.category in EncouragementPlan.GENERAL)
        // Never the message meant only for a day without a completed wird.
        for (r in 0..20) {
            val recent = messages.map { it.id }.shuffled(java.util.Random(r.toLong()))
            assertFalse(EncouragementPlan.generalReplacement(messages, recent)!!.onlyWithoutWirdToday)
        }
        // The least recently shown first.
        val general = messages.filter { it.category in EncouragementPlan.GENERAL && !it.onlyWithoutWirdToday }.map { it.id }
        assertEquals(general.last(), EncouragementPlan.generalReplacement(messages, recent = general.dropLast(1))!!.id)
    }

    // ---- reboot, dismissal, duplicates ----

    private val card = EncouragementCard("enc:$day:1000", 41, "general", t0 + hour, "")

    @Test
    fun aValidCardComesBackAfterARebootWithTheSameMessage() {
        assertTrue(EncouragementPlan.restores(card, t0, enabled = true, display = "card", dismissedKey = ""))
        assertEquals(card, EncouragementCard.parse(card.toJson()))
    }

    @Test
    fun aSwipedAwayCardStaysAwayForItsTime() {
        assertFalse(EncouragementPlan.restores(card, t0, enabled = true, display = "card", dismissedKey = card.key))
        // The next planned time's card shows again.
        assertTrue(EncouragementPlan.restores(card.copy(key = "enc:$day:1300"), t0, enabled = true, display = "card", dismissedKey = card.key))
    }

    @Test
    fun noCardWhenOffWithTheAlertDisplayOrWhenItsTimeIsOver() {
        assertFalse(EncouragementPlan.restores(card, t0, enabled = false, display = "card", dismissedKey = ""))
        assertFalse(EncouragementPlan.restores(card, t0, enabled = true, display = "alert", dismissedKey = ""))
        assertFalse(EncouragementPlan.restores(card, card.until - 30_000L, enabled = true, display = "card", dismissedKey = ""))
        assertFalse(EncouragementPlan.restores(null, t0, enabled = true, display = "card", dismissedKey = ""))
        assertNull(EncouragementCard.parse("not json"))
        assertNull(EncouragementCard.parse(null))
    }

    @Test
    fun slotsCarryTheEndOfThePermittedHoursAndOlderPayloadsStillParse() {
        val array = org.json.JSONArray()
            .put(org.json.JSONObject().put("key", "a").put("at", t0).put("date", day).put("period", "night").put("until", t0 + hour).put("quietAt", t0 + 30 * min))
            .put(org.json.JSONObject().put("key", "b").put("at", t0).put("date", day).put("period", "night").put("until", t0 + hour))
        val slots = EncouragementPlan.parseSlots(array)
        assertEquals(t0 + 30 * min, slots[0].quietAt)
        assertEquals(0L, slots[1].quietAt)
    }

    // ---- the notification itself (read from the source, as other native contract tests do) ----

    private val source = File("src/main/java/com/dithar/app/reminders/EncouragementScheduler.kt").readText()
    private val cardSource = source.substringAfter("private fun postCard(").substringBefore("private fun cardDismissIntent(")

    @Test
    fun theCardNeverMakesASoundVibratesPopsUpOrWakesTheScreen() {
        assertTrue(cardSource.contains("setSound(null, null)"))
        assertTrue(cardSource.contains("enableVibration(false)"))
        assertTrue(cardSource.contains("enableLights(false)"))
        assertTrue(cardSource.contains(".setOnlyAlertOnce(true)"))
        assertTrue(cardSource.contains("setGroupAlertBehavior(Notification.GROUP_ALERT_SUMMARY)"))
        assertTrue(cardSource.contains(".setGroup(CARD_GROUP)"))
        for (forbidden in listOf("IMPORTANCE_HIGH", "setFullScreenIntent", "PowerManager", "WakeLock", "PRIORITY_HIGH", "setVibrate(long")) {
            assertFalse(forbidden, cardSource.contains(forbidden))
        }
        // No group summary is ever posted (that is what keeps its children silent).
        assertFalse(source.contains("setGroupSummary(true)"))
    }

    @Test
    fun theCardMayShowOnTheLockScreenIsOngoingAndLeavesByItself() {
        assertTrue(cardSource.contains("lockscreenVisibility = Notification.VISIBILITY_PUBLIC"))
        assertTrue(cardSource.contains(".setVisibility(Notification.VISIBILITY_PUBLIC)"))
        assertTrue(cardSource.contains(".setOngoing(true)"))
        assertTrue(cardSource.contains("setTimeoutAfter("))
        assertTrue(cardSource.contains(".setDeleteIntent(cardDismissIntent(context, card.key))"))
    }

    @Test
    fun oneCardIdItsOwnChannelAndNothingSharedWithThePrayerNotifications() {
        assertEquals(1, Regex("""manager\.notify\(CARD_NOTIFICATION_ID""").findAll(source).count())
        assertTrue(source.contains("""private const val CARD_CHANNEL = "dithar_encouragement_card""""))
        assertFalse(source.contains("dithar_next_prayer"))
        assertFalse(source.contains("NextPrayerOngoing"))
        assertFalse(source.contains("PrayerNotificationScheduler"))
        // Only the chosen display is on show.
        assertTrue(source.contains("if (!store.enabled || store.display != EncouragementPlan.DISPLAY_ALERT) manager.cancel(NOTIFICATION_ID)"))
        assertTrue(source.contains("manager.cancel(CARD_NOTIFICATION_ID)"))
    }

    // ---- a held-back alarm (HONOR "App launch") ----

    @Test
    fun theCardStaysUntilItsPeriodEndsNeverPastTheQuietHours() {
        // 09:00 in a morning period ending 12:00; the next time 11:00; quiet at 22:00.
        val s = EncouragementSlot("a", t0, day, "morning", until = t0 + 2 * hour, quietAt = t0 + 13 * hour, periodEnd = t0 + 3 * hour)
        assertEquals(t0 + 3 * hour, EncouragementPlan.visibleUntil(s, card = true))
        // The alert is unchanged: until the next time.
        assertEquals(t0 + 2 * hour, EncouragementPlan.visibleUntil(s, card = false))
        // The permitted hours end first: gone then.
        assertEquals(t0 + hour, EncouragementPlan.visibleUntil(s.copy(quietAt = t0 + hour), card = true))
        // An older app (no period end): as before.
        assertEquals(t0 + 2 * hour, EncouragementPlan.visibleUntil(s.copy(periodEnd = 0L), card = true))
    }

    @Test
    fun aTimeWhoseAlarmWasHeldIsStillPostedWithinItsPeriodAndTheNewestWins() {
        val a = EncouragementSlot("a", t0, day, "daytime", until = t0 + 2 * hour, quietAt = t0 + 13 * hour, periodEnd = t0 + 3 * hour)
        val b = EncouragementSlot("b", t0 + 2 * hour, day, "daytime", until = t0 + 3 * hour, quietAt = t0 + 13 * hour, periodEnd = t0 + 3 * hour)
        // DITHAR runs at 10:30 for the first time since 08:59: the 09:00 card is still due.
        assertEquals("a", EncouragementPlan.due(listOf(a, b), t0 + 90 * min, emptySet(), card = true).slot?.key)
        // At 11:30 both are due: the newer one is posted, the older is done without posting.
        val due = EncouragementPlan.due(listOf(a, b), t0 + 150 * min, emptySet(), card = true)
        assertEquals("b", due.slot?.key)
        assertEquals(setOf("a"), due.expired)
        // Past its period nothing is posted any more.
        assertNull(EncouragementPlan.due(listOf(a, b), t0 + 3 * hour, emptySet(), card = true).slot)
        // The alert keeps its 90-minute limit.
        assertNull(EncouragementPlan.due(listOf(a), t0 + 100 * min, emptySet(), card = false).slot)
    }

    @Test
    fun slotsCarryTheirPeriodEndAndOlderPayloadsStillParse() {
        val array = org.json.JSONArray()
            .put(org.json.JSONObject().put("key", "a").put("at", t0).put("date", day).put("period", "daytime").put("until", t0 + hour).put("periodEnd", t0 + 3 * hour))
            .put(org.json.JSONObject().put("key", "b").put("at", t0).put("date", day).put("period", "daytime").put("until", t0 + hour))
        val slots = EncouragementPlan.parseSlots(array)
        assertEquals(t0 + 3 * hour, slots[0].periodEnd)
        assertEquals(0L, slots[1].periodEnd)
    }

    @Test
    fun aDueTimeIsDecidedWheneverDitharRunsNotOnlyByItsOwnAlarm() {
        val scheduler = File("src/main/java/com/dithar/app/reminders/RemindersScheduler.kt").readText()
        // App sync (opened or closed): decided at once, not by an alarm set for "now".
        assertTrue(source.contains("return catchUp(context, \"sync\", now) ?: arm(context, now)"))
        // A reboot, an update, a time change.
        assertTrue(scheduler.contains("EncouragementScheduler.catchUp(context, \"catch-up:reschedule\", now) ?: EncouragementScheduler.arm(context, now)"))
        // Any other DITHAR reminder alarm: after it, so the gap between two reminders still applies.
        val receiver = scheduler.substring(scheduler.indexOf("class RemindersReceiver"), scheduler.indexOf("class RemindersRescheduleReceiver"))
        assertTrue(receiver.indexOf("EncouragementScheduler.catchUp(") > receiver.indexOf("RemindersScheduler.ACTION_WIDGET_REFRESH ->"))
        // Never an alarm clock: no alarm icon, no "next alarm" anywhere.
        assertFalse(source.contains("setAlarmClock"))
        assertFalse(scheduler.contains("setAlarmClock"))
    }

    @Test
    fun everyStepIsTracedAndTheTraceNeverChangesWhatIsPosted() {
        for (stage in listOf("\"sync\"", "\"arm\"", "\"decide\"", "\"card\"", "\"alert\"")) assertTrue(stage, source.contains("EncouragementTrace.log(context, $stage") || source.contains("context, $stage,"))
        val trace = File("src/main/java/com/dithar/app/reminders/EncouragementTrace.kt").readText()
        assertFalse(trace.contains("notify("))
        assertFalse(trace.contains("AlarmManager"))
    }

    @Test
    fun rebootsAndAppUpdatesBringTheCardBack() {
        val scheduler = File("src/main/java/com/dithar/app/reminders/RemindersScheduler.kt").readText()
        assertTrue(scheduler.contains("EncouragementScheduler.restoreCard(context, now)"))
        assertTrue(scheduler.contains("EncouragementScheduler.ACTION_CARD_DISMISSED -> EncouragementScheduler.onCardDismissed("))
        // A sync from the app only updates a card on show; it never brings back one the user swiped away.
        assertTrue(source.contains("refreshCard(context, store, now, restoreIfMissing = false)"))
    }
}
