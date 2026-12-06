package com.dithar.app.reminders

import android.Manifest
import android.app.NotificationManager
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.os.PowerManager
import android.os.Process
import android.util.Log
import androidx.core.app.NotificationManagerCompat
import com.dithar.app.audioadhkar.AudioAdhkarScheduler
import com.dithar.app.audioadhkar.BackgroundLaunchManager
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * The Encouragement & Dhikr reminders' delivery trace: every arm, every alarm or catch-up that runs,
 * each decision (post / wait / skip, and why) and each notify result, with the permission, channel
 * and battery state a phone decides delivery by. Shows on a real device WHERE delivery stops.
 *
 * Kept in a small file in the app's private storage (bounded) and mirrored to logcat under [TAG]:
 *   adb shell run-as com.dithar.app cat files/encouragement_trace.log   (debug builds)
 *   adb logcat -s DitharEncouragement
 * Read-only for behaviour: nothing here changes what is posted or when. Never throws.
 */
object EncouragementTrace {
    const val TAG = "DitharEncouragement"
    private const val FILE_NAME = "encouragement_trace.log"
    private const val MAX_BYTES = 256 * 1024L
    private val lock = Any()
    private val stamp = SimpleDateFormat("yyyy-MM-dd HH:mm:ss.SSS Z", Locale.US)

    fun time(millis: Long): String = synchronized(stamp) { stamp.format(Date(millis)) }

    fun log(context: Context, stage: String, message: String) {
        try {
            val line = "${time(System.currentTimeMillis())} pid=${Process.myPid()} [$stage] $message"
            Log.i(TAG, line)
            synchronized(lock) {
                val file = File(context.applicationContext.filesDir, FILE_NAME)
                file.appendText(line + "\n")
                if (file.length() > MAX_BYTES) {
                    // Keep the newer half.
                    val text = file.readText()
                    file.writeText(text.substring(text.length / 2).substringAfter('\n'))
                }
            }
        } catch (e: Exception) {
            Log.w(TAG, "trace write failed", e)
        }
    }

    /** What decides whether Android (and the phone maker) lets the reminder through while DITHAR is closed. */
    fun state(context: Context): String = try {
        val power = context.getSystemService(PowerManager::class.java)
        val bucket = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) context.getSystemService(UsageStatsManager::class.java)?.appStandbyBucket ?: -1 else -1
        val permission = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
        "notificationsEnabled=${NotificationManagerCompat.from(context).areNotificationsEnabled()} postPermission=$permission" +
            " exactAlarms=${AudioAdhkarScheduler.canScheduleExact(context)} batteryUnrestricted=${power?.isIgnoringBatteryOptimizations(context.packageName)}" +
            " standbyBucket=$bucket screenOn=${power?.isInteractive} doze=${power?.isDeviceIdleMode}" +
            " launchManaged=${BackgroundLaunchManager.isManaged(Build.MANUFACTURER, Build.BRAND)} device=${Build.MANUFACTURER}/${Build.MODEL}/sdk${Build.VERSION.SDK_INT}"
    } catch (e: Exception) {
        "state unavailable: ${e.javaClass.simpleName}"
    }

    /** A channel as the user (or the phone) left it: importance 0 = blocked; lockscreen -1 = hidden there. */
    fun channel(manager: NotificationManager, id: String): String = try {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            "channel=n/a"
        } else {
            val c = manager.getNotificationChannel(id)
            if (c == null) "channel $id=missing" else "channel $id importance=${c.importance} lockscreen=${c.lockscreenVisibility}"
        }
    } catch (e: Exception) {
        "channel $id unreadable: ${e.javaClass.simpleName}"
    }
}
