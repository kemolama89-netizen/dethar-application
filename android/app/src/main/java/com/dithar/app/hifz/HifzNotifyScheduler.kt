package com.dithar.app.hifz

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationManagerCompat
import com.dithar.app.NotificationRoutes
import com.dithar.app.audioadhkar.AudioAdhkarScheduler

/**
 * The Hifz daily reminder (Phase 4B): one alarm (re-arming always replaces it), exact when "Alarms &
 * reminders" is allowed, else inexact. At most one notification a day under one fixed id (a new one
 * replaces the last, never stacks), only on a prepared day that still has tasks, never for a past day.
 * Posting or tapping records nothing: tasks are completed only by the user's own rating in «خطتي».
 */
object HifzNotifyScheduler {
    private const val REQ_ALARM = 7601
    const val NOTIFICATION_ID = 7610
    private const val CHANNEL = "dithar_hifz_plan"
    const val ACTION_DAILY = "com.dithar.app.hifz.DAILY"

    private fun alarmIntent(context: Context): PendingIntent = PendingIntent.getBroadcast(
        context,
        REQ_ALARM,
        Intent(context, HifzNotifyReceiver::class.java).setAction(ACTION_DAILY),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )

    /** Arms the next reminder from what is stored; cancels when off or no prepared day is left. Returns when, or null. */
    fun arm(context: Context, now: Long = System.currentTimeMillis()): Long? {
        val store = HifzNotifyStore(context)
        val alarm = context.getSystemService(AlarmManager::class.java)
        val p = alarmIntent(context)
        val at = if (store.enabled) HifzNotifyPlan.nextFire(now, store.minutes, store.notices.map { it.date }, store.postedFor) else null
        if (at == null) {
            alarm.cancel(p)
            store.scheduledAt = 0L
            return null
        }
        store.scheduledAt = at
        if (AudioAdhkarScheduler.canScheduleExact(context)) {
            alarm.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p)
        } else {
            alarm.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p)
        }
        return at
    }

    /**
     * The alarm (main thread) and the app's syncs (plugin thread) both may post today's reminder: one at a
     * time, so the check of postedFor and the post can never interleave into two.
     */
    private val lock = Any()

    /** The alarm fired: post today's reminder (once, on time), then arm the next prepared day. */
    fun deliver(context: Context, now: Long = System.currentTimeMillis()): Unit = synchronized(lock) {
        val store = HifzNotifyStore(context)
        if (store.enabled && HifzNotifyPlan.shouldPost(now, store.minutes, store.notices.map { it.date }, store.postedFor)) postToday(context, store, now)
        arm(context, now)
    }

    /**
     * Notifications were blocked when today's reminder was due, and the app has just synced (it does on
     * every return, e.g. from Android's settings after allowing them): post it now if still within the
     * 2-hour window. Past it, nothing late; the next day is as usual.
     */
    fun catchUpBlocked(context: Context, now: Long = System.currentTimeMillis()): Unit = synchronized(lock) {
        val store = HifzNotifyStore(context)
        if (store.enabled && HifzNotifyPlan.shouldCatchUp(now, store.minutes, store.notices.map { it.date }, store.postedFor, store.blockedFor)) postToday(context, store, now)
    }

    /**
     * Today's reminder, only if Android will show it: then the day counts as reminded. Blocked, it is
     * recorded as not delivered (blockedFor), so allowing notifications later that day can still bring it.
     */
    private fun postToday(context: Context, store: HifzNotifyStore, now: Long) {
        val today = HifzNotifyPlan.localDate(now)
        val notice = store.notices.firstOrNull { it.date == today } ?: return
        if (!canPost(context)) {
            store.blockedFor = today
            return
        }
        store.postedFor = today
        store.blockedFor = null
        store.postedText = HifzNotifyStore.textOf(notice)
        post(context, notice, now, silent = false)
    }

    /** Notifications allowed for DITHAR, and this reminder's own channel not turned off by the user. */
    private fun canPost(context: Context): Boolean {
        if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) return false
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = context.getSystemService(NotificationManager::class.java).getNotificationChannel(CHANNEL)
            if (channel != null && channel.importance == NotificationManager.IMPORTANCE_NONE) return false
        }
        return true
    }

    /** A new set arrived: today's shown reminder follows it (updated in place, or removed). */
    fun refreshPosted(context: Context, now: Long = System.currentTimeMillis()): Unit = synchronized(lock) {
        val store = HifzNotifyStore(context)
        val today = HifzNotifyPlan.localDate(now)
        val notice = store.notices.firstOrNull { it.date == today }
        when (HifzNotifyPlan.postedAction(today, store.enabled, store.postedFor, store.postedText, notice?.let(HifzNotifyStore::textOf))) {
            HifzNotifyPlan.Posted.CANCEL -> cancelPosted(context)
            HifzNotifyPlan.Posted.UPDATE -> {
                store.postedText = HifzNotifyStore.textOf(notice!!)
                // Only while it is still shown: a reminder the user dismissed doesn't come back.
                if (isShowing(context)) post(context, notice, now, silent = true)
            }
            HifzNotifyPlan.Posted.KEEP -> {}
        }
    }

    private fun isShowing(context: Context): Boolean = try {
        context.getSystemService(NotificationManager::class.java).activeNotifications.any { it.id == NOTIFICATION_ID }
    } catch (_: Exception) {
        false
    }

    private fun post(context: Context, notice: HifzNotice, now: Long, silent: Boolean) {
        val manager = context.getSystemService(NotificationManager::class.java)
        val en = HifzNotifyStore(context).language == "en"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            manager.createNotificationChannel(NotificationChannel(CHANNEL, if (en) "Memorization & revision reminder" else "تذكير الحفظ والمراجعة", NotificationManager.IMPORTANCE_DEFAULT))
        }
        @Suppress("DEPRECATION")
        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(context, CHANNEL) else Notification.Builder(context)
        builder
            .setSmallIcon(android.R.drawable.ic_menu_agenda)
            .setContentTitle(notice.title)
            .setContentText(notice.body.lineSequence().first())
            .setStyle(Notification.BigTextStyle().bigText(notice.body))
            // Opens «خطتي» on today's plan (route "hifz-plan"); opening it records nothing.
            .setContentIntent(NotificationRoutes.openIntent(context, NotificationRoutes.HIFZ_PLAN))
            .setAutoCancel(true)
            .setOnlyAlertOnce(silent)
        // About today only: it goes at midnight, so a past day's reminder never lingers.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) builder.setTimeoutAfter((HifzNotifyPlan.endOfDay(now) - now).coerceAtLeast(1_000L))
        try {
            manager.notify(NOTIFICATION_ID, builder.build())
        } catch (_: SecurityException) {
            // Notifications not allowed (Android 13+): nothing is posted.
        }
    }

    fun cancelPosted(context: Context) {
        context.getSystemService(NotificationManager::class.java).cancel(NOTIFICATION_ID)
    }
}

/** The daily alarm. Not exported: only AlarmManager reaches it. */
class HifzNotifyReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == HifzNotifyScheduler.ACTION_DAILY) HifzNotifyScheduler.deliver(context)
    }
}

/** Alarms don't survive a reboot, an app update or a time/zone change: re-arm from what is stored. */
class HifzNotifyRescheduleReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        HifzNotifyScheduler.arm(context)
    }
}
