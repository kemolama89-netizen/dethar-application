package com.dithar.app.hifz

import java.util.Calendar
import java.util.TimeZone

/**
 * One prepared day of the Hifz daily reminder (lib/hifzNotify.ts builds it from the day's actual tasks
 * in «خطتي»): its local [date] ("YYYY-MM-DD") and its text, already in the interface language.
 */
data class HifzNotice(val date: String, val title: String, val body: String)

/** When the reminder fires and whether a firing posts. Pure, for unit tests. */
object HifzNotifyPlan {
    /** At most this many days are prepared; after the last one nothing comes until the app prepares more. */
    const val MAX_DAYS = 14

    /** A firing this much after the chosen time (a deep Doze, an inexact alarm) posts nothing: never late. */
    const val LATE_LIMIT_MILLIS = 2 * 60 * 60_000L

    /**
     * The next time at [minutes] (local) on a prepared date that hasn't had its reminder ([postedFor]) and
     * is still ahead of [now]. Null when none is left: the prepared window has run out, or every day is done.
     * A time already passed today is never caught up: the reminder of a missed day never comes.
     */
    fun nextFire(now: Long, minutes: Int, dates: Collection<String>, postedFor: String?, zone: TimeZone = TimeZone.getDefault()): Long? {
        for (date in dates.sorted()) {
            if (date == postedFor) continue
            val at = timeOn(date, minutes, zone) ?: continue
            if (at > now) return at
        }
        return null
    }

    /**
     * Whether a firing at [now] posts: today is a prepared date, today hasn't had its reminder, its time
     * has come, and it is not more than [LATE_LIMIT_MILLIS] late.
     */
    fun shouldPost(now: Long, minutes: Int, dates: Collection<String>, postedFor: String?, zone: TimeZone = TimeZone.getDefault()): Boolean {
        val today = localDate(now, zone)
        if (today !in dates || today == postedFor) return false
        val at = timeOn(today, minutes, zone) ?: return false
        return now >= at && now - at <= LATE_LIMIT_MILLIS
    }

    /**
     * Today's reminder was due while notifications were blocked ([blockedFor] is today), so it wasn't
     * delivered. Once they are allowed again it posts now — but only under [shouldPost]'s own rules: not
     * yet posted today and at most [LATE_LIMIT_MILLIS] after the chosen time. A reminder that was never
     * blocked is never caught up here, so a passed time still waits for the next day.
     */
    fun shouldCatchUp(now: Long, minutes: Int, dates: Collection<String>, postedFor: String?, blockedFor: String?, zone: TimeZone = TimeZone.getDefault()): Boolean =
        blockedFor == localDate(now, zone) && shouldPost(now, minutes, dates, postedFor, zone)

    /** What a new set of prepared days does to the reminder already shown. */
    enum class Posted { KEEP, UPDATE, CANCEL }

    /**
     * After the app sends a new set: today's reminder, if one was posted, follows today's tasks. Changed
     * tasks update it in place (silently); none left, or the reminder turned off, removes it. A reminder
     * from an earlier day never stays.
     */
    fun postedAction(today: String, enabled: Boolean, postedFor: String?, postedText: String?, todayText: String?): Posted = when {
        postedFor != today -> Posted.CANCEL
        !enabled || todayText == null -> Posted.CANCEL
        todayText != postedText -> Posted.UPDATE
        else -> Posted.KEEP
    }

    /** [minutes] past midnight on [date] (local), or null for a malformed date. */
    fun timeOn(date: String, minutes: Int, zone: TimeZone = TimeZone.getDefault()): Long? {
        val parts = date.split("-").mapNotNull { it.toIntOrNull() }
        if (parts.size != 3) return null
        return Calendar.getInstance(zone).apply {
            clear()
            set(parts[0], parts[1] - 1, parts[2], minutes / 60, minutes % 60, 0)
        }.timeInMillis
    }

    /** The first moment of the day after [now]'s: a reminder about today removes itself then. */
    fun endOfDay(now: Long, zone: TimeZone = TimeZone.getDefault()): Long = Calendar.getInstance(zone).apply {
        timeInMillis = now
        set(Calendar.HOUR_OF_DAY, 0)
        set(Calendar.MINUTE, 0)
        set(Calendar.SECOND, 0)
        set(Calendar.MILLISECOND, 0)
        add(Calendar.DAY_OF_YEAR, 1)
    }.timeInMillis

    fun localDate(millis: Long, zone: TimeZone = TimeZone.getDefault()): String {
        val cal = Calendar.getInstance(zone).apply { timeInMillis = millis }
        return "%04d-%02d-%02d".format(cal.get(Calendar.YEAR), cal.get(Calendar.MONTH) + 1, cal.get(Calendar.DAY_OF_MONTH))
    }
}
