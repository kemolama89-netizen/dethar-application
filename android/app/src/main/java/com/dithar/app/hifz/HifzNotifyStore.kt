package com.dithar.app.hifz

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * Native copy of the Hifz reminder's setting and prepared days (JS stays the source of truth), so the
 * alarm works while the app isn't running. Its own preferences file: no other notification's is touched.
 */
class HifzNotifyStore(context: Context) {
    private val prefs = context.applicationContext.getSharedPreferences("dithar_hifz_notify", Context.MODE_PRIVATE)

    var enabled: Boolean
        get() = prefs.getBoolean("enabled", false)
        set(value) = prefs.edit().putBoolean("enabled", value).apply()

    var minutes: Int
        get() = prefs.getInt("minutes", 7 * 60)
        set(value) = prefs.edit().putInt("minutes", value.coerceIn(0, 24 * 60 - 1)).apply()

    /** The interface language, for the channel's name. */
    var language: String
        get() = prefs.getString("language", "ar") ?: "ar"
        set(value) = prefs.edit().putString("language", value).apply()

    /** The local day a reminder was last posted for: never a second one that day. */
    var postedFor: String?
        get() = prefs.getString("posted_for", null)
        set(value) = prefs.edit().putString("posted_for", value).apply()

    /** The local day whose reminder was due while notifications were blocked: not delivered, so it may still come once allowed. */
    var blockedFor: String?
        get() = prefs.getString("blocked_for", null)
        set(value) = prefs.edit().putString("blocked_for", value).apply()

    /** The text of the reminder posted that day, so a new set updates it only when it changed. */
    var postedText: String?
        get() = prefs.getString("posted_text", null)
        set(value) = prefs.edit().putString("posted_text", value).apply()

    var notices: List<HifzNotice>
        get() = prefs.getString("notices", null)?.let { raw ->
            try {
                parseNotices(JSONArray(raw))
            } catch (_: Exception) {
                emptyList()
            }
        } ?: emptyList()
        set(value) = prefs.edit().putString("notices", toJson(value).toString()).apply()

    var scheduledAt: Long
        get() = prefs.getLong("scheduled_at", 0L)
        set(value) = prefs.edit().putLong("scheduled_at", value).apply()

    companion object {
        private val DATE = Regex("^\\d{4}-\\d{2}-\\d{2}$")

        /** Null when anything is missing or invalid: no reminder rather than a wrong one. */
        fun parseNotice(o: JSONObject?): HifzNotice? {
            if (o == null) return null
            val date = o.optString("date").takeIf { DATE.matches(it) } ?: return null
            val title = o.optString("title").takeIf { it.isNotBlank() } ?: return null
            val body = o.optString("body").takeIf { it.isNotBlank() } ?: return null
            return HifzNotice(date, title, body)
        }

        /** Valid notices only, one per date (the first), in date order, at most [HifzNotifyPlan.MAX_DAYS]. */
        fun parseNotices(a: JSONArray?): List<HifzNotice> {
            if (a == null) return emptyList()
            val byDate = LinkedHashMap<String, HifzNotice>()
            for (i in 0 until a.length()) {
                val n = parseNotice(a.optJSONObject(i)) ?: continue
                if (n.date !in byDate) byDate[n.date] = n
            }
            return byDate.values.sortedBy { it.date }.take(HifzNotifyPlan.MAX_DAYS)
        }

        fun toJson(notices: List<HifzNotice>): JSONArray = JSONArray().apply {
            for (n in notices) put(JSONObject().put("date", n.date).put("title", n.title).put("body", n.body))
        }

        fun textOf(n: HifzNotice): String = n.title + "\n" + n.body
    }
}
