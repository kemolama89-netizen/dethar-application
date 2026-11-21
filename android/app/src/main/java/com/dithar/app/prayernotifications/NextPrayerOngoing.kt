package com.dithar.app.prayernotifications

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import com.dithar.app.NotificationRoutes
import com.dithar.app.audioadhkar.AudioAdhkarStore
import org.json.JSONArray
import org.json.JSONObject

/** One prayer for the persistent next-prayer notification, as JS computed it (lib/nextPrayerNotification.ts). */
data class NextPrayerEntry(val prayer: String, val at: Long, val title: String, val text: String)

/** Pure (Android-free) choice of what the notification shows, unit-tested on the JVM. */
object NextPrayerPlan {
    /** The alarm fires this long after a prayer's time, so the prayer is surely past when it does. */
    const val AFTER_MILLIS = 1_000L

    /** The prayer the notification counts down to at [now]: the first still ahead. Null when none is left. */
    fun next(entries: List<NextPrayerEntry>, now: Long): NextPrayerEntry? = entries.filter { it.at > now }.minByOrNull { it.at }

    /** Shown, unless the user dismissed the notification for this very prayer (it comes back with the next one). */
    fun shows(next: NextPrayerEntry, dismissedAt: Long): Boolean = next.at != dismissedAt

    /** When to move on: just after [next]'s time. */
    fun refreshAt(next: NextPrayerEntry): Long = next.at + AFTER_MILLIS
}

class NextPrayerStore(context: Context) {
    private val prefs = context.applicationContext.getSharedPreferences("dithar_next_prayer", Context.MODE_PRIVATE)

    var enabled: Boolean
        get() = prefs.getBoolean("enabled", false)
        set(value) {
            prefs.edit().putBoolean("enabled", value).commit()
        }

    var entries: List<NextPrayerEntry>
        get() = parse(prefs.getString("entries", null))
        set(value) {
            prefs.edit().putString("entries", JSONArray(value.map { JSONObject().put("prayer", it.prayer).put("at", it.at).put("title", it.title).put("text", it.text) }).toString()).commit()
        }

    /** The prayer (its time) whose notification the user swiped away; 0 = none. */
    var dismissedAt: Long
        get() = prefs.getLong("dismissed_at", 0L)
        set(value) {
            prefs.edit().putLong("dismissed_at", value).commit()
        }

    companion object {
        fun parseEntry(obj: JSONObject) = NextPrayerEntry(obj.getString("prayer"), obj.getLong("at"), obj.getString("title"), obj.getString("text"))

        fun parse(raw: String?): List<NextPrayerEntry> {
            if (raw.isNullOrEmpty()) return emptyList()
            return try {
                val array = JSONArray(raw)
                (0 until array.length()).map { parseEntry(array.getJSONObject(it)) }
            } catch (_: Exception) {
                emptyList()
            }
        }
    }
}

/**
 * The optional persistent notification naming the next prayer and its time, with Android's own
 * countdown to it (a count-down chronometer: it ticks by itself, nothing wakes the phone for it).
 * Quiet by construction: its channel has no sound and no vibration, it alerts only once, and it never
 * pops up. It may show on the lock screen, as the user's Android settings allow.
 *
 * It removes itself at the prayer's time (so a late alarm never leaves a countdown past zero), and an
 * alarm just after that time shows the next prayer. Re-shown after a reboot, an app update or a time
 * change (PrayerNotificationRescheduleReceiver) and with every sync from the app. Swiped away, it stays
 * away for that prayer and returns with the next.
 */
object NextPrayerOngoing {
    const val CHANNEL_ID = "dithar_next_prayer"
    private const val NOTIFICATION_ID = 74_100
    private const val ALARM_REQUEST_CODE = 7410
    private const val DISMISS_REQUEST_CODE = 7411
    const val ACTION_REFRESH = "com.dithar.app.NEXT_PRAYER_REFRESH"
    const val ACTION_DISMISSED = "com.dithar.app.NEXT_PRAYER_DISMISSED"
    const val EXTRA_AT = "at"

    /** Shows (or removes) the notification for [now], and arms the alarm for the next change. */
    fun refresh(context: Context, now: Long = System.currentTimeMillis()) {
        val store = NextPrayerStore(context)
        val manager = context.getSystemService(NotificationManager::class.java)
        val alarms = context.getSystemService(AlarmManager::class.java)
        val next = if (store.enabled) NextPrayerPlan.next(store.entries, now) else null
        if (next == null) {
            manager.cancel(NOTIFICATION_ID)
            alarms.cancel(alarmIntent(context))
            return
        }
        if (NextPrayerPlan.shows(next, store.dismissedAt)) post(context, manager, next, now) else manager.cancel(NOTIFICATION_ID)
        arm(context, alarms, NextPrayerPlan.refreshAt(next))
    }

    /** Exact when "Alarms & reminders" is allowed, else inexact (the notification is already gone at the prayer's time either way). */
    private fun arm(context: Context, alarms: AlarmManager, at: Long) {
        val intent = alarmIntent(context)
        try {
            if (PrayerNotificationScheduler.canScheduleExact(context)) alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, intent)
            else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, intent)
        } catch (_: SecurityException) {
            alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, intent)
        }
    }

    private fun post(context: Context, manager: NotificationManager, next: NextPrayerEntry, now: Long) {
        val en = AudioAdhkarStore(context).language == "en"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            // Default importance so it can be on the lock screen and in the status bar — with no sound, no
            // vibration and no light, it never alerts; a pop-up needs high importance, which it never has.
            val channel = NotificationChannel(CHANNEL_ID, if (en) "Next prayer" else "الصلاة القادمة", NotificationManager.IMPORTANCE_DEFAULT).apply {
                description = if (en) "The next prayer, its time and the time left" else "الصلاة القادمة ووقتها والوقت المتبقي"
                setSound(null, null)
                enableVibration(false)
                vibrationPattern = null
                enableLights(false)
                setShowBadge(false)
                lockscreenVisibility = Notification.VISIBILITY_PUBLIC
            }
            manager.createNotificationChannel(channel)
        }
        @Suppress("DEPRECATION")
        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(context, CHANNEL_ID) else Notification.Builder(context).setPriority(Notification.PRIORITY_DEFAULT).setSound(null).setVibrate(null)
        builder
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle(next.title)
            .setContentText(next.text)
            // The header counts down to the prayer by itself (Android 7+).
            .setWhen(next.at)
            .setShowWhen(true)
            .setUsesChronometer(true)
            .setChronometerCountDown(true)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setLocalOnly(true)
            .setCategory(Notification.CATEGORY_STATUS)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setContentIntent(NotificationRoutes.openIntent(context, NotificationRoutes.PRAYER))
            .setDeleteIntent(dismissIntent(context, next.at))
        // Gone at the prayer's time, whenever the alarm for the next one arrives (Android 8+).
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) builder.setTimeoutAfter((next.at - now).coerceAtLeast(1_000L))
        manager.notify(NOTIFICATION_ID, builder.build())
    }

    private fun alarmIntent(context: Context): PendingIntent = PendingIntent.getBroadcast(
        context,
        ALARM_REQUEST_CODE,
        Intent(context, NextPrayerReceiver::class.java).setAction(ACTION_REFRESH),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )

    private fun dismissIntent(context: Context, at: Long): PendingIntent = PendingIntent.getBroadcast(
        context,
        DISMISS_REQUEST_CODE,
        Intent(context, NextPrayerReceiver::class.java).setAction(ACTION_DISMISSED).putExtra(EXTRA_AT, at),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
}

/** The prayer's time passed (show the next one), or the user swiped the notification away (keep it away for that prayer). */
class NextPrayerReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            NextPrayerOngoing.ACTION_DISMISSED -> NextPrayerStore(context).dismissedAt = intent.getLongExtra(NextPrayerOngoing.EXTRA_AT, 0L)
            NextPrayerOngoing.ACTION_REFRESH -> NextPrayerOngoing.refresh(context)
        }
    }
}
