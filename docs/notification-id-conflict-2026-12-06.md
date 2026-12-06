# Notification ID conflict: prayer notifications vs reminders (found 2026-12-06, fixed 2026-12-06)

**Fixed, at the user's request (final review before the APK).** Confirmed real: neither side posts with a
tag, so the identity is the bare id. Prayer notifications moved to **7450–7454**
(`PrayerNotificationPlan.NOTIFICATION_ID_BASE`); the reminders keep 7410/7411. The prayer side was moved
because a prayer notification still shown under its old id at update time expires by itself after 5
minutes, while a dhikr reminder has no expiry. Nothing else changed: no channel, adhan, alarm or
scheduling. `NotificationIdsTest` (Android unit test) now reads every `…NOTIFICATION_ID = n` constant in
the native sources, plus the prayer and timed-content ids, and fails on any duplicate. Not yet observed
on a device.

The original finding follows.

Found during the Phase 4B (Hifz reminder) review. **Not part of Phase 4B and not changed.** Prayer
notifications are protected: change only when the user asks, then run /dithar-qa.

## The conflict

Android keeps one notification per ID per app, whatever the channel: posting with an ID already shown
replaces that notification.

| ID | Prayer notification | Other notification |
|---|---|---|
| 7410 | Fajr: `PrayerNotificationPlan.notificationId("fajr")` = `7410 + 0` (`prayernotifications/PrayerNotificationLogic.kt:78`) | Dhikr reminder: `REMINDER_NOTIFICATION_ID = 7410` (`reminders/RemindersScheduler.kt:251`) |
| 7411 | Dhuhr: `7410 + 1` | End-of-day summary: `SUMMARY_NOTIFICATION_ID = 7411` (`reminders/RemindersScheduler.kt:252`) |

Asr, Maghrib and Isha (7412–7414) collide with nothing found. The Hifz reminder (7610) and the Qur'an
Journey (7510) are not involved.

## Effect

- Fajr's notification shown, then a dhikr reminder posts: the Fajr notification is replaced (or the other way).
- Dhuhr's notification shown, then the daily summary posts: the same.
- `RemindersScheduler` cancelling its reminder (`cancel(REMINDER_NOTIFICATION_ID)`) also removes a shown Fajr notification.

Prayer notifications expire by themselves after 5 minutes (`NotificationExpiry`), so the overlap window is
short, but it is real.

## Origin

Already in committed code (`7410 + PRAYERS` first appears in 1efbfe1). Not observed on a device.

## For a future review

Move one side to an unused range (for example prayer IDs to 7450–7454) and add a unit test that collects
every fixed notification ID in `android/app/src/main/java` and asserts they are unique. Needs the user's
approval and /dithar-qa, since it touches prayer notifications.
