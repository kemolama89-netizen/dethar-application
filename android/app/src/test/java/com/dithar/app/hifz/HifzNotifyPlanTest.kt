package com.dithar.app.hifz

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.util.Calendar
import java.util.TimeZone

/**
 * Phase 4B: the Hifz daily reminder — when it fires, that it posts once a day on a prepared day only,
 * never late and never for a past day, that it stops after the prepared window, how a new set updates
 * or removes today's shown reminder, the stored days' validation, and its re-arming and tap wiring.
 */
class HifzNotifyPlanTest {
    private val zone = TimeZone.getTimeZone("Asia/Kuwait")

    private fun at(y: Int, m: Int, d: Int, h: Int, min: Int): Long = Calendar.getInstance(zone).apply {
        clear()
        set(y, m - 1, d, h, min, 0)
    }.timeInMillis

    private fun days(from: Int, count: Int) = (from until from + count).map { "2026-03-%02d".format(it) }

    @Test
    fun firesTodayAtTheTimeWhenStillAhead() {
        assertEquals(at(2026, 3, 10, 7, 0), HifzNotifyPlan.nextFire(at(2026, 3, 10, 6, 0), 7 * 60, days(10, 14), null, zone))
    }

    @Test
    fun aPassedTimeIsNeverCaughtUp_itWaitsForTheNextPreparedDay() {
        assertEquals(at(2026, 3, 11, 7, 0), HifzNotifyPlan.nextFire(at(2026, 3, 10, 9, 0), 7 * 60, days(10, 14), null, zone))
    }

    @Test
    fun atMostOneADay_aPostedDayIsSkipped() {
        assertEquals(at(2026, 3, 11, 21, 0), HifzNotifyPlan.nextFire(at(2026, 3, 10, 6, 0), 21 * 60, days(10, 14), "2026-03-10", zone))
        assertFalse(HifzNotifyPlan.shouldPost(at(2026, 3, 10, 21, 1), 21 * 60, days(10, 14), "2026-03-10", zone))
    }

    @Test
    fun aDayWithoutANotice_allTasksDone_isSkipped() {
        // Today (10th) was finished: the app sent the days without it.
        val dates = days(11, 13)
        assertEquals(at(2026, 3, 11, 7, 0), HifzNotifyPlan.nextFire(at(2026, 3, 10, 6, 0), 7 * 60, dates, null, zone))
        assertFalse(HifzNotifyPlan.shouldPost(at(2026, 3, 10, 7, 0), 7 * 60, dates, null, zone))
    }

    @Test
    fun stopsAfterThePreparedWindow() {
        val dates = days(10, 14) // the 10th to the 23rd
        assertEquals(at(2026, 3, 23, 7, 0), HifzNotifyPlan.nextFire(at(2026, 3, 23, 6, 0), 7 * 60, dates, "2026-03-22", zone))
        assertNull(HifzNotifyPlan.nextFire(at(2026, 3, 23, 8, 0), 7 * 60, dates, "2026-03-23", zone))
        assertNull(HifzNotifyPlan.nextFire(at(2026, 3, 30, 6, 0), 7 * 60, dates, null, zone))
        assertFalse(HifzNotifyPlan.shouldPost(at(2026, 3, 24, 7, 0), 7 * 60, dates, null, zone))
        assertNull(HifzNotifyPlan.nextFire(at(2026, 3, 10, 6, 0), 7 * 60, emptyList(), null, zone))
    }

    @Test
    fun missedDaysNeverAccumulate_noReminderForAPastDay() {
        // The phone was off for three days: only today's comes, at its time; the missed ones never do.
        val dates = days(10, 14)
        assertEquals(at(2026, 3, 13, 7, 0), HifzNotifyPlan.nextFire(at(2026, 3, 13, 6, 30), 7 * 60, dates, null, zone))
        assertTrue(HifzNotifyPlan.shouldPost(at(2026, 3, 13, 7, 0), 7 * 60, dates, null, zone))
    }

    @Test
    fun aLateFiringPostsNothing() {
        val dates = days(10, 14)
        assertTrue(HifzNotifyPlan.shouldPost(at(2026, 3, 10, 7, 0), 7 * 60, dates, null, zone))
        assertTrue(HifzNotifyPlan.shouldPost(at(2026, 3, 10, 9, 0), 7 * 60, dates, null, zone))
        assertFalse(HifzNotifyPlan.shouldPost(at(2026, 3, 10, 9, 1), 7 * 60, dates, null, zone))
        assertFalse(HifzNotifyPlan.shouldPost(at(2026, 3, 10, 6, 59), 7 * 60, dates, null, zone))
    }

    @Test
    fun reArmingAfterARebootOrATimeChangeFindsTheSameNextReminder() {
        val dates = days(10, 14)
        // After a reboot at 06:00 the same day: the same alarm as before.
        assertEquals(at(2026, 3, 10, 7, 0), HifzNotifyPlan.nextFire(at(2026, 3, 10, 6, 0), 7 * 60, dates, null, zone))
        // The clock was set back after today's reminder: no second one today.
        assertEquals(at(2026, 3, 11, 7, 0), HifzNotifyPlan.nextFire(at(2026, 3, 10, 5, 0), 7 * 60, dates, "2026-03-10", zone))
        // A new time zone: the same local time on the same local date.
        val london = TimeZone.getTimeZone("Europe/London")
        val next = HifzNotifyPlan.nextFire(at(2026, 3, 10, 6, 0), 7 * 60, dates, null, london)!!
        assertEquals("2026-03-10", HifzNotifyPlan.localDate(next, london))
        assertEquals(7, Calendar.getInstance(london).apply { timeInMillis = next }.get(Calendar.HOUR_OF_DAY))
    }

    @Test
    fun aShownReminderFollowsANewSet() {
        val t = "2026-03-10"
        // Tasks changed (one done): updated in place.
        assertEquals(HifzNotifyPlan.Posted.UPDATE, HifzNotifyPlan.postedAction(t, true, t, "a\nb", "a\nc"))
        assertEquals(HifzNotifyPlan.Posted.KEEP, HifzNotifyPlan.postedAction(t, true, t, "a\nb", "a\nb"))
        // Every task done (no notice for today) or turned off: removed.
        assertEquals(HifzNotifyPlan.Posted.CANCEL, HifzNotifyPlan.postedAction(t, true, t, "a\nb", null))
        assertEquals(HifzNotifyPlan.Posted.CANCEL, HifzNotifyPlan.postedAction(t, false, t, "a\nb", "a\nb"))
        // Yesterday's never stays.
        assertEquals(HifzNotifyPlan.Posted.CANCEL, HifzNotifyPlan.postedAction(t, true, "2026-03-09", "a", "a"))
    }

    @Test
    fun blockedThenAllowedTheSameDay_postsWithinTwoHoursOnly() {
        val dates = days(10, 14)
        // Due at 07:00 while blocked; allowed again at 08:30 → it comes.
        assertTrue(HifzNotifyPlan.shouldCatchUp(at(2026, 3, 10, 8, 30), 7 * 60, dates, null, "2026-03-10", zone))
        // Exactly at the 2-hour limit → still comes; one minute past → nothing late.
        assertTrue(HifzNotifyPlan.shouldCatchUp(at(2026, 3, 10, 9, 0), 7 * 60, dates, null, "2026-03-10", zone))
        assertFalse(HifzNotifyPlan.shouldCatchUp(at(2026, 3, 10, 9, 1), 7 * 60, dates, null, "2026-03-10", zone))
    }

    @Test
    fun catchUp_neverASecondOne_neverForAnotherDay_neverWithoutABlock() {
        val dates = days(10, 14)
        val now = at(2026, 3, 10, 7, 30)
        // Already posted today (e.g. the alarm and a sync raced): no duplicate.
        assertFalse(HifzNotifyPlan.shouldCatchUp(now, 7 * 60, dates, "2026-03-10", "2026-03-10", zone))
        // Blocked yesterday: today is the usual alarm's, not a catch-up.
        assertFalse(HifzNotifyPlan.shouldCatchUp(now, 7 * 60, dates, null, "2026-03-09", zone))
        // Never blocked: a time that passed (phone off, time moved) is still never caught up.
        assertFalse(HifzNotifyPlan.shouldCatchUp(now, 7 * 60, dates, null, null, zone))
        // Today's tasks finished meanwhile (no prepared notice today): nothing.
        assertFalse(HifzNotifyPlan.shouldCatchUp(now, 7 * 60, days(11, 13), null, "2026-03-10", zone))
    }

    @Test
    fun blockedReminderIsNotMarkedDelivered_andEverySyncGivesItItsChance() {
        val scheduler = File("src/main/java/com/dithar/app/hifz/HifzNotifyScheduler.kt").readText()
        val postToday = Regex("""private fun postToday[\s\S]*?\n    }""").find(scheduler)!!.value
        // The permission check comes before the day is marked as reminded.
        assertTrue(postToday.indexOf("canPost(context)") in 0 until postToday.indexOf("store.postedFor = today"))
        assertTrue(postToday.contains("store.blockedFor = today"))
        for (fn in listOf("fun deliver", "fun catchUpBlocked", "fun refreshPosted")) assertTrue(fn, Regex("""$fn\(.*\): Unit = synchronized\(lock\)""").containsMatchIn(scheduler))
        val plugin = File("src/main/java/com/dithar/app/hifz/HifzNotifyPlugin.kt").readText()
        assertTrue(plugin.indexOf("HifzNotifyScheduler.catchUpBlocked(context)") in 0 until plugin.indexOf("HifzNotifyScheduler.arm(context)"))
    }

    @Test
    fun aRemindersEndIsTheEndOfItsDay() {
        assertEquals(at(2026, 3, 11, 0, 0), HifzNotifyPlan.endOfDay(at(2026, 3, 10, 7, 0), zone))
    }

    @Test
    fun storedDaysAreValidatedDedupedSortedAndAtMost14() {
        val a = JSONArray()
        for (d in (1..20).reversed()) a.put(JSONObject().put("date", "2026-03-%02d".format(d)).put("title", "t").put("body", "b$d"))
        a.put(JSONObject().put("date", "2026-03-01").put("title", "t").put("body", "duplicate"))
        a.put(JSONObject().put("date", "tomorrow").put("title", "t").put("body", "b"))
        a.put(JSONObject().put("date", "2026-03-30").put("title", "").put("body", "b"))
        val parsed = HifzNotifyStore.parseNotices(a)
        assertEquals(HifzNotifyPlan.MAX_DAYS, parsed.size)
        assertEquals((1..14).map { "2026-03-%02d".format(it) }, parsed.map { it.date })
        assertEquals("b1", parsed.first().body)
        assertTrue(HifzNotifyStore.parseNotices(null).isEmpty())
        val round = HifzNotifyStore.parseNotices(HifzNotifyStore.toJson(parsed))
        assertEquals(parsed, round)
    }

    @Test
    fun reArmedAfterRebootUpdateAndTimeChanges_andTheTapOpensThePlan() {
        val manifest = File("src/main/AndroidManifest.xml").readText()
        val block = Regex("""<receiver\s+android:name="\.hifz\.HifzNotifyRescheduleReceiver"[\s\S]*?</receiver>""").find(manifest)!!.value
        for (action in listOf("BOOT_COMPLETED", "MY_PACKAGE_REPLACED", "TIME_SET", "TIMEZONE_CHANGED", "SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED")) assertTrue(action, block.contains(action))
        assertTrue(block.contains("android:exported=\"false\""))
        assertTrue(manifest.contains("android:name=\".hifz.HifzNotifyReceiver\""))
        val scheduler = File("src/main/java/com/dithar/app/hifz/HifzNotifyScheduler.kt").readText()
        assertTrue(scheduler.contains("NotificationRoutes.openIntent(context, NotificationRoutes.HIFZ_PLAN)"))
        val main = File("src/main/java/com/dithar/app/MainActivity.java").readText()
        assertTrue(main.contains("registerPlugin(HifzNotifyPlugin.class)"))
    }

    @Test
    fun otherNotificationsAreUntouched_ownIdsChannelAndPreferences() {
        val journey = File("src/main/java/com/dithar/app/journey/JourneyScheduler.kt").readText()
        val hifz = File("src/main/java/com/dithar/app/hifz/HifzNotifyScheduler.kt").readText()
        for (id in Regex("""const val \w+ = (\d+)""").findAll(hifz).map { it.groupValues[1] }) assertFalse(id, journey.contains("= $id"))
        assertTrue(hifz.contains("\"dithar_hifz_plan\""))
        assertTrue(File("src/main/java/com/dithar/app/hifz/HifzNotifyStore.kt").readText().contains("\"dithar_hifz_notify\""))
    }
}
