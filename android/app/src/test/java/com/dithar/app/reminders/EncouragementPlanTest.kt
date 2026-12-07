package com.dithar.app.reminders

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class EncouragementPlanTest {
    private val day = "2026-11-27"
    private val t0 = 1_800_000_000_000L
    private val hour = 3_600_000L

    // Two messages per category is enough to see which category was chosen.
    private val messages = listOf("morning", "daytime", "evening", "night", "hereafter", "hope").flatMapIndexed { i, c ->
        listOf(EncouragementMessage(i * 10 + 1, c, "$c-1", false), EncouragementMessage(i * 10 + 2, c, "$c-2", c == "hope"))
    }

    private fun slot(period: String, at: Long = t0, until: Long = at + 2 * hour, key: String = "enc:$day:$period") = EncouragementSlot(key, at, day, period, until)

    private fun inputs(
        now: Long = t0,
        app: WirdDay = WirdDay("none", "none"),
        queue: List<QueuedListening> = emptyList(),
        readingUntil: Long = 0L,
        listening: Boolean = false,
        allowed: Boolean = true,
        adhanUntil: Long? = null,
        lastOther: Long = 0L,
        followUps: Set<String> = emptySet(),
        recent: List<Int> = emptyList(),
    ) = EncouragementPlan.Inputs(now, allowed, readingUntil, listening, adhanUntil, lastOther, day, app, queue, followUps, recent)

    private fun posted(d: EncouragementPlan.Decision): EncouragementPlan.Decision.Post {
        assertTrue("expected a post, got $d", d is EncouragementPlan.Decision.Post)
        return d as EncouragementPlan.Decision.Post
    }

    // ---- choosing by the time of day ----

    @Test
    fun eachPeriodGetsItsOwnMessagesAndNeverAnotherPeriods() {
        assertEquals("morning", posted(EncouragementPlan.decide(slot("morning"), messages, inputs())).message.category)
        assertEquals("evening", posted(EncouragementPlan.decide(slot("evening"), messages, inputs())).message.category)
        assertTrue(posted(EncouragementPlan.decide(slot("daytime"), messages, inputs())).message.category in listOf("daytime", "hereafter", "hope"))
        assertTrue(posted(EncouragementPlan.decide(slot("night"), messages, inputs())).message.category in listOf("night", "hereafter", "hope"))
        assertTrue(posted(EncouragementPlan.decide(slot("late"), messages, inputs())).message.category in EncouragementPlan.GENERAL)
        // Never a morning message outside the morning, nor an evening one outside the evening.
        for (period in listOf("daytime", "evening", "night", "late")) {
            for (r in 0 until 12) {
                val recent = (1..62).toList().shuffled(java.util.Random(r.toLong())).take(r * 3)
                assertTrue(period, posted(EncouragementPlan.decide(slot(period), messages, inputs(recent = recent))).message.category != "morning")
            }
        }
        for (period in listOf("morning", "daytime", "night", "late")) {
            assertTrue(period, posted(EncouragementPlan.decide(slot(period), messages, inputs())).message.category != "evening")
        }
    }

    @Test
    fun theAdhkarTitleOnlyForAdhkarMessages() {
        assertEquals("morning", posted(EncouragementPlan.decide(slot("morning"), messages, inputs())).title)
        assertEquals("evening", posted(EncouragementPlan.decide(slot("evening"), messages, inputs())).title)
        assertEquals("general", posted(EncouragementPlan.decide(slot("daytime"), messages, inputs())).title)
        assertEquals("general", posted(EncouragementPlan.decide(slot("morning"), messages, inputs(app = WirdDay("done", "none")))).title)
    }

    // ---- completion ----

    @Test
    fun morningAdhkarReadToTheEndStopsMorningReminders() {
        // The app recorded a completed Morning Adhkar (read to the end: lib/stats.ts getWirdProgress → "done").
        val d = posted(EncouragementPlan.decide(slot("morning"), messages, inputs(app = WirdDay("done", "none"))))
        assertTrue(d.message.category in EncouragementPlan.GENERAL)
        assertNull(d.followUp)
    }

    @Test
    fun morningAdhkarHeardToTheEndStopsMorningReminders_evenBeforeTheAppTookItIn() {
        // The background player finished the whole session; the app hasn't been opened since.
        val queue = listOf(QueuedListening("morning", "repetition", day), QueuedListening("morning", "session", day))
        assertEquals("done", EncouragementPlan.progress("morning", day, day, WirdDay("none", "none"), queue))
        val d = posted(EncouragementPlan.decide(slot("morning"), messages, inputs(queue = queue)))
        assertTrue(d.message.category in EncouragementPlan.GENERAL)
    }

    @Test
    fun eveningAdhkarByReadingOrByListeningStopsEveningReminders() {
        val byReading = posted(EncouragementPlan.decide(slot("evening"), messages, inputs(app = WirdDay("none", "done"))))
        assertTrue(byReading.message.category in EncouragementPlan.GENERAL)
        val byListening = posted(EncouragementPlan.decide(slot("evening"), messages, inputs(queue = listOf(QueuedListening("evening", "session", day)))))
        assertTrue(byListening.message.category in EncouragementPlan.GENERAL)
        // The morning's completion says nothing about the evening.
        assertEquals("evening", posted(EncouragementPlan.decide(slot("evening"), messages, inputs(app = WirdDay("done", "none")))).message.category)
    }

    @Test
    fun partialCompletionIsNotCompletion_andGetsAtMostOneFollowUp() {
        // Begun (some repetitions read, or a recording heard in part), not completed.
        val first = posted(EncouragementPlan.decide(slot("morning"), messages, inputs(app = WirdDay("partial", "none"))))
        assertEquals("morning", first.message.category)
        assertEquals("morning:$day", first.followUp)
        // Once that follow-up was sent, the rest of the morning is general reminders only.
        val later = posted(EncouragementPlan.decide(slot("morning", at = t0 + 2 * hour), messages, inputs(now = t0 + 2 * hour, app = WirdDay("partial", "none"), followUps = setOf("morning:$day"))))
        assertTrue(later.message.category in EncouragementPlan.GENERAL)
        assertNull(later.followUp)
        // Listening in part (queued, not yet taken in) is partial too.
        assertEquals("partial", EncouragementPlan.progress("morning", day, day, WirdDay("none", "none"), listOf(QueuedListening("morning", "listening", day))))
        // A follow-up used yesterday doesn't count today.
        assertEquals("morning:$day", posted(EncouragementPlan.decide(slot("morning"), messages, inputs(app = WirdDay("partial", "none"), followUps = setOf("morning:2026-11-26")))).followUp)
    }

    @Test
    fun yesterdaysProgressIsNotToday() {
        val stale = EncouragementPlan.Inputs(t0, true, 0, false, null, 0, "2026-11-26", WirdDay("done", "done"), listOf(QueuedListening("morning", "session", "2026-11-26")), emptySet(), emptyList())
        assertEquals("morning", posted(EncouragementPlan.decide(slot("morning"), messages, stale)).message.category)
    }

    @Test
    fun generalRemindersContinueAfterCompletion_withoutTheMissedWirdOne() {
        // Message *2 of "hope" is marked onlyWithoutWirdToday (like message 57).
        val missedWird = messages.first { it.onlyWithoutWirdToday }
        val all = messages.map { it.id }.filter { it != missedWird.id }
        // With every other message recently shown, the missed-wird one would be next — but not after a completed wird.
        val after = EncouragementPlan.decide(slot("night"), messages, inputs(app = WirdDay("done", "none"), recent = all))
        assertTrue(posted(after).message.id != missedWird.id)
        val without = EncouragementPlan.decide(slot("late"), messages, inputs(recent = all))
        assertEquals(missedWird.id, posted(without).message.id)
    }

    // ---- never interrupting, never together ----

    @Test
    fun aReadingOrListeningSessionIsNeverInterrupted() {
        val reading = EncouragementPlan.decide(slot("daytime"), messages, inputs(readingUntil = t0 + 60_000))
        assertEquals(EncouragementPlan.Decision.Wait(t0 + EncouragementPlan.WAIT_MILLIS), reading)
        val listening = EncouragementPlan.decide(slot("daytime"), messages, inputs(listening = true))
        assertEquals(EncouragementPlan.Decision.Wait(t0 + EncouragementPlan.WAIT_MILLIS), listening)
        // A session lasting past the slot's validity: the slot is dropped, never posted late.
        val shortSlot = slot("daytime", until = t0 + 5 * 60_000)
        assertEquals(EncouragementPlan.Decision.Skip, EncouragementPlan.decide(shortSlot, messages, inputs(listening = true)))
        // An old reading hold has run out: it posts.
        posted(EncouragementPlan.decide(slot("daytime"), messages, inputs(readingUntil = t0 - 1)))
    }

    @Test
    fun theAdhanAndAnotherReminderJustPostedMakeItWait() {
        assertEquals(EncouragementPlan.Decision.Wait(t0 + 20 * 60_000), EncouragementPlan.decide(slot("daytime"), messages, inputs(adhanUntil = t0 + 20 * 60_000)))
        assertEquals(EncouragementPlan.Decision.Wait(t0 - 60_000 + EncouragementPlan.GAP_MILLIS), EncouragementPlan.decide(slot("daytime"), messages, inputs(lastOther = t0 - 60_000)))
        posted(EncouragementPlan.decide(slot("daytime"), messages, inputs(lastOther = t0 - EncouragementPlan.GAP_MILLIS - 1)))
    }

    @Test
    fun noNotificationPermissionMeansNothingIsPosted() {
        assertEquals(EncouragementPlan.Decision.Skip, EncouragementPlan.decide(slot("morning"), messages, inputs(allowed = false)))
    }

    // ---- once, and in time ----

    @Test
    fun eachTimePostsOnce_andOnlyTheNewestOfSeveralDue() {
        val a = slot("morning", at = t0, until = t0 + 2 * hour, key = "a")
        val b = slot("morning", at = t0 + hour, until = t0 + 3 * hour, key = "b")
        val due = EncouragementPlan.due(listOf(a, b), t0 + hour, emptySet())
        assertEquals("b", due.slot!!.key)
        assertEquals(setOf("a"), due.expired)
        // Already posted (remembered before posting): a repeated alarm, a restart or a reboot finds nothing due.
        assertNull(EncouragementPlan.due(listOf(a, b), t0 + hour, setOf("a", "b")).slot)
        val kept = EncouragementPlan.rememberKeys(listOf("a"), setOf("b"))
        assertEquals(listOf("a", "b"), kept)
    }

    @Test
    fun afterARebootADueTimeStillValidPostsNow_andAStaleOneNever() {
        val s = slot("daytime", at = t0, until = t0 + 2 * hour, key = "s")
        // The phone came back 20 minutes after the time: still valid, posted right away.
        assertEquals(t0 + 20 * 60_000, EncouragementPlan.next(listOf(s), t0 + 20 * 60_000, emptySet(), 0L))
        // Back long after (beyond STALE, or after its validity): never posted late.
        assertNull(EncouragementPlan.due(listOf(s), t0 + EncouragementPlan.STALE_MILLIS + 1, emptySet()).slot)
        assertNull(EncouragementPlan.due(listOf(s), t0 + 2 * hour, emptySet()).slot)
        // A wait in progress: looked at again at its end, not before.
        assertEquals(t0 + 10 * 60_000, EncouragementPlan.next(listOf(s), t0 + 60_000, emptySet(), t0 + 10 * 60_000))
        // Nothing pending: the next planned time.
        val n = slot("night", at = t0 + 5 * hour, key = "n")
        assertEquals(t0 + 5 * hour, EncouragementPlan.next(listOf(s, n), t0 + hour, setOf("s"), 0L))
    }

    @Test
    fun rotationAvoidsRepeatsUntilTheCategoryIsUsedUp() {
        val pool = messages.filter { it.category == "daytime" || it.category in EncouragementPlan.GENERAL }
        var recent = emptyList<Int>()
        val seen = mutableListOf<Int>()
        repeat(pool.size) {
            val m = EncouragementPlan.pick(pool, recent)!!
            seen += m.id
            recent = EncouragementPlan.remember(recent, m.id)
        }
        assertEquals(pool.map { it.id }.toSet(), seen.toSet())
        // Then the one shown longest ago comes back first.
        assertEquals(seen.first(), EncouragementPlan.pick(pool, recent)!!.id)
    }

    @Test
    fun exactAlarmsAreSetForTheTimeItself() {
        assertEquals(t0 + 11 * hour, EncouragementPlan.wakeAt(t0 + 11 * hour, t0, exact = true))
        // Inexact but near: the time itself too.
        assertEquals(t0 + EncouragementPlan.INEXACT_STEP_MILLIS, EncouragementPlan.wakeAt(t0 + EncouragementPlan.INEXACT_STEP_MILLIS, t0, exact = false))
    }

    @Test
    fun inexactAlarmsStepTowardsTheTimeAndArriveCloseToItEvenWhenAlwaysLate() {
        // Armed at 22:00 for 09:00 (11 hours ahead), as when DITHAR is closed the evening before.
        val target = t0 + 11 * hour
        for (lateness in listOf(0.0, 0.5, 0.75)) {
            var now = t0
            var steps = 0
            while (true) {
                val wake = EncouragementPlan.wakeAt(target, now, exact = false)
                // Android may deliver an inexact alarm up to ~75% of its lead time late.
                val fired = wake + ((wake - now) * lateness).toLong()
                if (wake == target) {
                    assertTrue("lateness $lateness: ${(fired - target) / 60_000} min late", fired - target <= 15 * 60_000L)
                    break
                }
                // A step always arrives before the time itself, so nothing is missed.
                assertTrue("lateness $lateness: step at $fired after $target", fired < target)
                assertTrue(fired > now)
                now = fired
                steps++
                assertTrue("too many wake-ups: $steps", steps <= 10)
            }
        }
    }

    @Test
    fun parsingDropsBrokenEntries() {
        val slots = org.json.JSONArray("""[{"key":"k","at":1,"date":"$day","period":"morning","until":2},{"key":"","at":1,"date":"d","period":"p","until":2},{"bad":1}]""")
        assertEquals(1, EncouragementPlan.parseSlots(slots).size)
        val msgs = org.json.JSONArray("""[{"id":1,"category":"morning","text":"نص","onlyWithoutWirdToday":false},{"id":2,"category":"morning","text":""},{"id":3,"category":"morning","ar":"an old payload's field"}]""")
        assertEquals(1, EncouragementPlan.parseMessages(msgs).size)
    }
}
