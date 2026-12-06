package com.dithar.app.reminders

import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/**
 * Every alarm aimed at RemindersReceiver must have a branch in its onReceive. An alarm without one
 * fires and is silently dropped, and the scheduler it belongs to is never re-armed: that is how the
 * Encouragement & Dhikr reminders were never delivered (2026-11-29).
 */
class ReceiverRoutingTest {
    private val dir = File("src/main/java/com/dithar/app/reminders")

    private fun onReceiveBody(): String {
        val source = File(dir, "RemindersScheduler.kt").readText()
        val start = source.indexOf("class RemindersReceiver")
        assertTrue("RemindersReceiver not found", start >= 0)
        val end = source.indexOf("class RemindersRescheduleReceiver", start).takeIf { it > 0 } ?: source.length
        return source.substring(start, end)
    }

    /** "Owner.ACTION_NAME" for every action constant declared in a file that targets RemindersReceiver. */
    private fun actionsAimedAtReceiver(): List<String> {
        val constant = Regex("""const val (ACTION\w*) = "com\.dithar\.app\.reminders\.[A-Z_]+"""")
        val owner = Regex("""\bobject (\w+)""")
        val files = dir.listFiles { f -> f.extension == "kt" }.orEmpty()
            .filter { it.readText().contains("RemindersReceiver::class.java") }
        return files.flatMap { file ->
            val text = file.readText()
            constant.findAll(text).map { match ->
                val obj = owner.findAll(text.substring(0, match.range.first)).lastOrNull()?.groupValues?.get(1)
                "${obj ?: error("no object before ${match.groupValues[1]} in ${file.name}")}.${match.groupValues[1]}"
            }.toList()
        }
    }

    @Test
    fun everyActionAimedAtTheReceiverIsRouted() {
        val actions = actionsAimedAtReceiver()
        // The scan itself must find the known alarms, or it proves nothing.
        assertTrue(actions.toString(), actions.containsAll(listOf(
            "RemindersScheduler.ACTION_REMINDER",
            "RemindersScheduler.ACTION_SUMMARY",
            "RemindersScheduler.ACTION_WIDGET_REFRESH",
            "TimedContentScheduler.ACTION_TIMED",
            "EncouragementScheduler.ACTION",
        )))
        val body = onReceiveBody()
        val missing = actions.filterNot { Regex("""${Regex.escape(it)}\s*->""").containsMatchIn(body) }
        assertTrue("Not routed in RemindersReceiver.onReceive: $missing", missing.isEmpty())
    }

    @Test
    fun theEncouragementAlarmDelivers() {
        assertTrue(Regex("""EncouragementScheduler\.ACTION\s*->\s*EncouragementScheduler\.deliver\(context\)""").containsMatchIn(onReceiveBody()))
    }
}
