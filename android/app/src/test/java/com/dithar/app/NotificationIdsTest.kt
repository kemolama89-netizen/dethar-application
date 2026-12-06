package com.dithar.app

import com.dithar.app.prayernotifications.PrayerNotificationPlan
import com.dithar.app.reminders.TimedContentPlan
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Android keeps one notification per (tag, id) per app, and the app posts without tags: two features
 * sharing an id replace (or cancel) each other's notification. Found 2026-12-06: Fajr and Dhuhr (7410,
 * 7411) shared ids with the dhikr reminder and the end-of-day summary. Every fixed id must be unique.
 */
class NotificationIdsTest {
    private val main = File("src/main/java/com/dithar/app")

    /** Every `…NOTIFICATION_ID = <number>` constant in the native sources, with where it is. */
    private fun constants(): List<Pair<String, Int>> {
        val re = Regex("""\b(\w*NOTIFICATION_ID)\s*=\s*([\d_]+)\b""")
        return main.walkTopDown().filter { it.isFile && (it.extension == "kt" || it.extension == "java") }.flatMap { f ->
            re.findAll(f.readText()).map { m -> "${f.name}:${m.groupValues[1]}" to m.groupValues[2].replace("_", "").toInt() }
        }.toList()
    }

    @Test
    fun everyFixedNotificationIdIsUnique() {
        val found = constants()
        assertTrue("expected the known constants to be found", found.size >= 10)
        val prayers = PrayerNotificationPlan.PRAYERS.map { "prayer:$it" to PrayerNotificationPlan.notificationId(it) }
        val timed = listOf("asr", "friday", "whiteDays", "kahf", "unknown").map { "timed:$it" to TimedContentPlan.notificationId(it) }
        val all = found + prayers + timed
        val clashes = all.groupBy { it.second }.filterValues { it.size > 1 }
        assertEquals("notification ids shared: $clashes", emptyMap<Int, List<Pair<String, Int>>>(), clashes)
    }

    @Test
    fun prayerIdsNoLongerShareTheRemindersIds() {
        val ids = PrayerNotificationPlan.PRAYERS.map(PrayerNotificationPlan::notificationId)
        assertEquals(listOf(7450, 7451, 7452, 7453, 7454), ids)
    }
}
