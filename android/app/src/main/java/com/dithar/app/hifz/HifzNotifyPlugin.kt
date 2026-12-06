package com.dithar.app.hifz

import android.Manifest
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import com.dithar.app.audioadhkar.AudioAdhkarScheduler
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import org.json.JSONObject

/**
 * Bridge between the web UI (lib/hifzNotifyNative.ts) and the Hifz daily reminder: stores the days JS
 * prepared from «خطتي» and re-arms. A tap opens the app through the notification route "hifz-plan"
 * (NotificationRoutes), the same path as the other screen-routed notifications.
 */
@CapacitorPlugin(
    name = "DitharHifzNotify",
    permissions = [Permission(alias = "notifications", strings = [Manifest.permission.POST_NOTIFICATIONS])],
)
class HifzNotifyPlugin : Plugin() {
    /**
     * { enabled, minutes, language, notices } — saved, today's shown reminder updated, a reminder blocked
     * earlier today posted if notifications are allowed again (within 2 hours), then re-armed. Safe to repeat.
     */
    @PluginMethod
    fun setHifzNotices(call: PluginCall) {
        val store = HifzNotifyStore(context)
        store.enabled = call.getBoolean("enabled", false) == true
        store.minutes = call.getInt("minutes") ?: (7 * 60)
        store.language = call.getString("language") ?: store.language
        store.notices = if (store.enabled) HifzNotifyStore.parseNotices(call.getArray("notices")) else emptyList()
        HifzNotifyScheduler.refreshPosted(context)
        // Today's reminder found notifications blocked and they are allowed now: it comes, if still within 2 hours.
        HifzNotifyScheduler.catchUpBlocked(context)
        val at = HifzNotifyScheduler.arm(context)
        call.resolve(JSObject().put("nextAt", at ?: JSONObject.NULL))
    }

    @PluginMethod
    fun getStatus(call: PluginCall) {
        val store = HifzNotifyStore(context)
        val at = store.scheduledAt
        val power = context.getSystemService(PowerManager::class.java)
        call.resolve(
            JSObject()
                .put("notifications", NotificationManagerCompat.from(context).areNotificationsEnabled())
                .put("exact", AudioAdhkarScheduler.canScheduleExact(context))
                .put("batteryUnrestricted", power?.isIgnoringBatteryOptimizations(context.packageName) ?: false)
                .put("nextAt", if (at > 0) at else JSONObject.NULL)
                .put("preparedThrough", store.notices.lastOrNull()?.date ?: JSONObject.NULL),
        )
    }

    @PluginMethod
    fun openNotificationSettings(call: PluginCall) {
        val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
        } else {
            Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}"))
        }
        try {
            context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (_: Exception) {
        }
        call.resolve()
    }

    /** Android 12+: DITHAR's "Alarms & reminders" page. */
    @PluginMethod
    fun openExactAlarmSettings(call: PluginCall) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            try {
                context.startActivity(
                    Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:${context.packageName}")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
                )
            } catch (_: Exception) {
            }
        }
        call.resolve()
    }
}
