import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, ImagePlus } from "lucide-react";
import { useLanguage } from "../theme/LanguageContext";
import { encouragementLabels, reminderLabels, timedContentLabels } from "../data/reminderLabels";
import { ASR_LEAD_CHOICES, loadTimedContentSettings, saveTimedContentSettings, TIMED_KINDS } from "../lib/timedContent";
import type { TimedContentSettings, TimedKind } from "../lib/timedContent";
import { knownPrayerLocation } from "../lib/prayerSchedule";
import { ENCOURAGEMENT_DISPLAYS, ENCOURAGEMENT_INTERVALS, loadEncouragementSettings, saveEncouragementSettings } from "../lib/encouragementReminders";
import type { EncouragementSettings } from "../lib/encouragementReminders";
import { useTodayActivity } from "../lib/useTodayActivity";
import {
  REMINDER_INTERVALS,
  clearCustomBackground,
  hasAnyCategory,
  loadCustomBackground,
  loadReminderSettings,
  saveCustomBackground,
  saveReminderSettings,
} from "../lib/reminderSettings";
import type { BackgroundMode, ReminderSettings } from "../lib/reminderSettings";
import { REMINDER_CATEGORIES, reminderRotationPool } from "../lib/reminderContent";
import type { ReminderCategory } from "../lib/reminderContent";
import { BACKGROUNDS, backgroundUrl } from "../lib/reminderBackgrounds";
import { RemindersNative, isRemindersNativeAvailable } from "../lib/remindersNative";
import { AudioAdhkarNative, isAudioAdhkarNativeAvailable } from "../lib/audioAdhkarNative";
import { SpiritualReminderView } from "./SpiritualReminderView";
import { BackgroundCropper } from "./BackgroundCropper";
import { BackgroundLaunchHint } from "./BackgroundLaunchHint";

// Settings → التذكيرات: reminders (on/off, notifications on/off, content
// kinds, interval, permitted period), the full-screen experience and a
// content preview. Settings → ودجت الشاشة الرئيسية (WidgetSettingsView): the
// home-screen widget — explained as distinct from notifications — and the
// background shared by the widget and the full-screen experience. Both pages
// read and write the same reminder settings; saving notifies remindersSync.ts,
// which re-syncs native at once.

const CARD = { borderColor: "var(--color-gold-soft)", background: "var(--color-surface)" };
// At least 44 px tall: a comfortable tap target for the selects and time pickers.
const INPUT_CLASS = "min-h-[44px] rounded-lg border px-2 py-1 text-[13px]";
const INPUT_STYLE = { borderColor: "var(--color-gold-soft)", background: "var(--color-surface)", color: "var(--color-text-primary)" };
const muted = { color: "var(--color-text-muted)" };
const primaryText = { color: "var(--color-text-primary)" };

function Switch({ checked, onChange, label, on, off }: { checked: boolean; onChange: () => void; label: string; on: string; off: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className="relative shrink-0 rounded-full border px-4 py-1.5 text-[12.5px] font-medium after:absolute after:inset-x-0 after:-inset-y-2"
      style={{
        borderColor: checked ? "var(--color-gold)" : "var(--color-gold-soft)",
        background: checked ? "var(--color-primary)" : "var(--color-surface)",
        color: checked ? "var(--color-gold-on-primary)" : "var(--color-text-primary)",
      }}
    >
      {checked ? off : on}
    </button>
  );
}

function ToggleRow({ title, hint, checked, onChange, t }: { title: string; hint?: string; checked: boolean; onChange: () => void; t: (typeof reminderLabels)["ar"] }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13.5px] font-semibold" style={primaryText}>
            {title}
          </p>
          <p className="text-[11.5px]" style={muted}>
            {checked ? t.on : t.off}
          </p>
        </div>
        <Switch checked={checked} onChange={onChange} label={title} on={t.enable} off={t.disable} />
      </div>
      {hint && (
        <p className="text-[11.5px] leading-[1.6]" style={muted}>
          {hint}
        </p>
      )}
    </div>
  );
}

/**
 * The time-based content notifications (lib/timedContent.ts): one switch, which moments, and how
 * long before Asr. Independent of the interval reminders above; asks for the notification
 * permission on an explicit enable tap only.
 */
function TimedContentCard({ t, native }: { t: (typeof reminderLabels)["ar"]; native: boolean }) {
  const { language } = useLanguage();
  const tl = timedContentLabels[language];
  const [settings, setSettings] = useState<TimedContentSettings>(() => loadTimedContentSettings());
  const update = (next: TimedContentSettings) => {
    setSettings(next);
    saveTimedContentSettings(next);
  };
  async function toggle() {
    if (!settings.enabled && isAudioAdhkarNativeAvailable()) await AudioAdhkarNative.requestPermissions({ permissions: ["notifications"] }).catch(() => {});
    update({ ...settings, enabled: !settings.enabled });
  }
  const kindLabel: Record<TimedKind, string> = { asr: tl.asr, friday: tl.friday, kahf: tl.kahf, whiteDays: tl.whiteDays };
  return (
    <Card data-timed-content="">
      <ToggleRow title={tl.master} hint={tl.sectionHint} checked={settings.enabled} onChange={() => void toggle()} t={t} />
      <div className="flex flex-col gap-2" style={{ opacity: settings.enabled ? 1 : 0.6 }}>
        {TIMED_KINDS.map((k) => (
          <label key={k} className="flex min-h-[44px] cursor-pointer items-center gap-2 text-[13px]" style={primaryText}>
            <input type="checkbox" data-timed-kind={k} checked={settings.kinds[k]} onChange={() => update({ ...settings, kinds: { ...settings.kinds, [k]: !settings.kinds[k] } })} style={{ accentColor: "var(--color-primary)" }} />
            {kindLabel[k]}
          </label>
        ))}
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="timed-asr-lead" className="text-[13px]" style={primaryText}>
            {tl.asrLead}
          </label>
          <select
            id="timed-asr-lead"
            data-timed-asr-lead=""
            value={settings.asrLeadMinutes}
            onChange={(e) => update({ ...settings, asrLeadMinutes: Number(e.target.value) as TimedContentSettings["asrLeadMinutes"] })}
            className={INPUT_CLASS}
            style={{ borderColor: "var(--color-gold-soft)", background: "var(--color-surface)", ...primaryText }}
          >
            {ASR_LEAD_CHOICES.map((m) => (
              <option key={m} value={m}>
                {tl.minutes(m)}
              </option>
            ))}
          </select>
        </div>
        {settings.enabled && !knownPrayerLocation() && (
          <p className="text-[11px]" style={muted} data-timed-needs-location="">
            {tl.needsLocation}
          </p>
        )}
        {!native && (
          <p className="text-[11px]" style={muted}>
            {tl.webOnly}
          </p>
        )}
      </div>
    </Card>
  );
}

/**
 * The Encouragement & Dhikr reminders (lib/encouragementReminders.ts): one switch, every 2 or 3 hours,
 * the permitted hours. Independent of the interval reminders above; asks for the notification
 * permission on an explicit enable tap only. While on, a past-tense line says when today's Morning or
 * Evening Adhkar reminders stopped because they were completed — never a promised future time.
 */
function EncouragementCard({ t, native }: { t: (typeof reminderLabels)["ar"]; native: boolean }) {
  const { language } = useLanguage();
  const el = encouragementLabels[language];
  const [settings, setSettings] = useState<EncouragementSettings>(() => loadEncouragementSettings());
  const { activity } = useTodayActivity();
  // HONOR/Huawei: their "App launch" manager can hold these reminders once DITHAR is closed (EncouragementTrace.kt).
  const [launchManaged, setLaunchManaged] = useState(false);
  useEffect(() => {
    if (!native || !isAudioAdhkarNativeAvailable()) return;
    let cancelled = false;
    AudioAdhkarNative.getDiagnostics()
      .then((d) => !cancelled && setLaunchManaged(d.backgroundLaunchManaged === true))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [native]);
  const update = (next: EncouragementSettings) => {
    setSettings(next);
    saveEncouragementSettings(next);
  };
  async function toggle() {
    const enabling = !settings.enabled;
    if (enabling && isAudioAdhkarNativeAvailable()) await AudioAdhkarNative.requestPermissions({ permissions: ["notifications"] }).catch(() => {});
    update({ ...settings, enabled: !settings.enabled });
    // On an explicit enable tap only: without "Alarms & reminders" Android may deliver them late, so
    // its page opens (Android 12+). Declined, they still come close to their times (EncouragementPlan.wakeAt).
    if (enabling && isAudioAdhkarNativeAvailable()) {
      const exact = await AudioAdhkarNative.canScheduleExactAlarms().catch(() => ({ granted: true }));
      if (!exact.granted) await AudioAdhkarNative.openExactAlarmSettings().catch(() => {});
    }
  }
  const done = { morning: activity.wirds.includes("morning"), evening: activity.wirds.includes("evening") };
  const stopped = done.morning && done.evening ? el.stopped.both : done.morning ? el.stopped.morning : done.evening ? el.stopped.evening : null;
  return (
    <Card data-encouragement="">
      <ToggleRow title={el.master} hint={el.sectionHint} checked={settings.enabled} onChange={() => void toggle()} t={t} />
      <p className="-mt-1 text-[11.5px] leading-[1.6]" style={muted}>
        {el.completionHint}
      </p>
      {settings.enabled && !knownPrayerLocation() && (
        // On but unable to work: said plainly, as readable as the status line (never a faint footnote).
        <p className="text-[12px] font-medium leading-[1.6]" style={primaryText} data-encouragement-needs-location="">
          {el.needsLocation}
        </p>
      )}
      {settings.enabled && launchManaged && <BackgroundLaunchHint t={el} storageKey="dithar.encouragement.backgroundLaunchHintDismissed" />}
      {settings.enabled && stopped && (
        <p className="text-[12px] font-medium leading-[1.6]" style={primaryText} data-encouragement-stopped="">
          {stopped}
        </p>
      )}
      <div className="flex flex-col gap-2" style={{ opacity: settings.enabled ? 1 : 0.6 }}>
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="encouragement-display" className="text-[13px]" style={primaryText}>
            {el.display}
          </label>
          <select
            id="encouragement-display"
            data-encouragement-display=""
            value={settings.display}
            onChange={(e) => update({ ...settings, display: e.target.value as EncouragementSettings["display"] })}
            className={INPUT_CLASS}
            style={INPUT_STYLE}
          >
            {ENCOURAGEMENT_DISPLAYS.map((d) => (
              <option key={d} value={d}>
                {el.displays[d]}
              </option>
            ))}
          </select>
        </div>
        <p className="-mt-1 text-[11px] leading-[1.6]" style={muted} data-encouragement-display-hint="">
          {el.displayHints[settings.display]}
        </p>
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="encouragement-interval" className="text-[13px]" style={primaryText}>
            {el.interval}
          </label>
          <select
            id="encouragement-interval"
            data-encouragement-interval=""
            value={settings.intervalMinutes}
            onChange={(e) => update({ ...settings, intervalMinutes: Number(e.target.value) as EncouragementSettings["intervalMinutes"] })}
            className={INPUT_CLASS}
            style={INPUT_STYLE}
          >
            {ENCOURAGEMENT_INTERVALS.map((m) => (
              <option key={m} value={m}>
                {el.hours(m / 60)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="encouragement-start" className="text-[13px]" style={primaryText}>
            {el.from}
          </label>
          <input id="encouragement-start" type="time" value={settings.startTime} onChange={(e) => e.target.value && update({ ...settings, startTime: e.target.value })} className={INPUT_CLASS} style={INPUT_STYLE} />
        </div>
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="encouragement-end" className="text-[13px]" style={primaryText}>
            {el.to}
          </label>
          <input id="encouragement-end" type="time" value={settings.endTime} onChange={(e) => e.target.value && update({ ...settings, endTime: e.target.value })} className={INPUT_CLASS} style={INPUT_STYLE} />
        </div>
        <p className="text-[11px]" style={muted}>
          {el.periodHint}
        </p>
        {!native && (
          <p className="text-[11px]" style={muted}>
            {el.webOnly}
          </p>
        )}
      </div>
    </Card>
  );
}

function Card({ children, ...rest }: { children: ReactNode } & Record<string, unknown>) {
  return (
    <div className="mt-3 flex flex-col gap-3 rounded-2xl border p-4" style={CARD} {...rest}>
      {children}
    </div>
  );
}

/** One example per kind, for the preview list. */
function previewItems() {
  const pool = reminderRotationPool();
  return REMINDER_CATEGORIES.map((c) => pool.find((i) => i.category === c)).filter((i) => i !== undefined);
}

export function RemindersSettingsView({ onBack, onOpenWidget }: { onBack: () => void; onOpenWidget: () => void }) {
  const { language, dir } = useLanguage();
  const t = reminderLabels[language];
  const BackIcon = dir === "rtl" ? ChevronRight : ChevronLeft;
  const ForwardIcon = dir === "rtl" ? ChevronLeft : ChevronRight;
  const [settings, setSettings] = useState<ReminderSettings>(() => loadReminderSettings());
  const [previewId, setPreviewId] = useState<string | null>(null);
  const native = isRemindersNativeAvailable();

  function update(next: ReminderSettings) {
    setSettings(next);
    saveReminderSettings(next);
  }

  async function toggleEnabled() {
    // Android 13+ asks for the notification permission on an explicit enable tap only.
    if (!settings.enabled && settings.notifications && isAudioAdhkarNativeAvailable()) {
      await AudioAdhkarNative.requestPermissions({ permissions: ["notifications"] }).catch(() => {});
    }
    update({ ...settings, enabled: !settings.enabled });
  }

  function toggleCategory(c: ReminderCategory) {
    const next = { ...settings, categories: { ...settings.categories, [c]: !settings.categories[c] } };
    if (!hasAnyCategory(next)) return; // at least one kind stays on
    update(next);
  }

  return (
    <div className="flex flex-1 flex-col pb-4" data-reminders-settings="">
      <div className="dithar-sticky-header mt-1 flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label={t.back}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
          style={{ boxShadow: "inset 0 0 0 1.5px var(--color-gold)", background: "var(--color-surface)", ...primaryText }}
        >
          <BackIcon size={18} strokeWidth={1.8} />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-center text-[17px] font-bold" style={primaryText}>
          {t.pageTitle}
        </h1>
        <div className="h-9 w-9 shrink-0" aria-hidden="true" />
      </div>

      {!native && (
        <p className="mt-3 text-[11.5px] leading-[1.6]" style={muted}>
          {t.webOnly}
        </p>
      )}

      <Card data-reminders-master="">
        <ToggleRow title={t.master} hint={t.masterHint} checked={settings.enabled} onChange={() => void toggleEnabled()} t={t} />
      </Card>

      <TimedContentCard t={t} native={native} />
      <EncouragementCard t={t} native={native} />

      <div style={{ opacity: settings.enabled ? 1 : 0.6 }}>
        <Card>
          <ToggleRow title={t.notifications} hint={t.notificationsHint} checked={settings.notifications} onChange={() => update({ ...settings, notifications: !settings.notifications })} t={t} />
        </Card>

        <Card data-reminder-categories="">
          <p className="text-[13.5px] font-semibold" style={primaryText}>
            {t.categories}
          </p>
          {REMINDER_CATEGORIES.map((c) => (
            <label key={c} className="flex min-h-[44px] cursor-pointer items-center gap-2 text-[13px]" style={primaryText}>
              <input type="checkbox" data-category={c} checked={settings.categories[c]} onChange={() => toggleCategory(c)} style={{ accentColor: "var(--color-primary)" }} />
              {t.categoryNames[c]}
            </label>
          ))}
          <p className="text-[11px]" style={muted}>
            {t.oneCategoryNeeded}
          </p>
        </Card>

        <Card data-tour="reminder-schedule">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="reminder-interval" className="text-[13px]" style={primaryText}>
              {t.interval}
            </label>
            <select id="reminder-interval" value={settings.intervalMinutes} onChange={(e) => update({ ...settings, intervalMinutes: Number(e.target.value) })} className={INPUT_CLASS} style={INPUT_STYLE}>
              {REMINDER_INTERVALS.map((m) => (
                <option key={m} value={m}>
                  {t.intervalLabel(m)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="reminder-start" className="text-[13px]" style={primaryText}>
              {t.periodStart}
            </label>
            <input id="reminder-start" type="time" value={settings.startTime} onChange={(e) => e.target.value && update({ ...settings, startTime: e.target.value })} className={INPUT_CLASS} style={INPUT_STYLE} />
          </div>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="reminder-end" className="text-[13px]" style={primaryText}>
              {t.periodEnd}
            </label>
            <input id="reminder-end" type="time" value={settings.endTime} onChange={(e) => e.target.value && update({ ...settings, endTime: e.target.value })} className={INPUT_CLASS} style={INPUT_STYLE} />
          </div>
          <p className="text-[11.5px] leading-[1.6]" style={muted}>
            {t.periodHint}
          </p>
        </Card>
      </div>

      <Card data-reminder-fullscreen="">
        <ToggleRow title={t.fullScreen} hint={t.fullScreenHint} checked={settings.fullScreen} onChange={() => update({ ...settings, fullScreen: !settings.fullScreen })} t={t} />
      </Card>

      <Card data-reminder-preview="">
        <p className="text-[13.5px] font-semibold" style={primaryText}>
          {t.previewTitle}
        </p>
        <p className="text-[11.5px]" style={muted}>
          {t.previewHint}
        </p>
        {previewItems().map((item) => (
          <button
            key={item.id}
            type="button"
            data-preview-item={item.id}
            onClick={() => setPreviewId(item.id)}
            className="rounded-xl border px-3 py-2 text-start"
            style={{ borderColor: "var(--color-gold-soft)" }}
          >
            <span className="block text-[11px] font-semibold" style={{ color: "var(--color-primary)" }}>
              {t.categoryTitle[item.category]}
            </span>
            <span dir="rtl" className="line-clamp-2 block text-[13.5px] leading-[1.8]" style={{ ...primaryText, fontFamily: "var(--font-display)" }}>
              {item.textAr}
            </span>
          </button>
        ))}
      </Card>

      <button
        type="button"
        onClick={onOpenWidget}
        data-open-widget-settings=""
        className="mt-3 flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-start"
        style={CARD}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[13.5px] font-semibold" style={primaryText}>
            {t.background}
          </span>
          <span className="block text-[11.5px]" style={muted}>
            {t.widgetTitle}
          </span>
        </span>
        <ForwardIcon size={16} strokeWidth={1.8} className="shrink-0" style={muted} />
      </button>

      {previewId && <SpiritualReminderView itemId={previewId} onClose={() => setPreviewId(null)} />}
    </div>
  );
}

export function WidgetSettingsView({ onBack }: { onBack: () => void }) {
  const { language, dir } = useLanguage();
  const t = reminderLabels[language];
  const BackIcon = dir === "rtl" ? ChevronRight : ChevronLeft;
  const [settings, setSettings] = useState<ReminderSettings>(() => loadReminderSettings());
  const [custom, setCustom] = useState(() => loadCustomBackground());
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [imageError, setImageError] = useState(false);
  const [widget, setWidget] = useState<{ count: number; pinSupported: boolean } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const native = isRemindersNativeAvailable();

  useEffect(() => {
    if (!native) return;
    const refresh = () => void RemindersNative.getWidgetStatus().then(setWidget, () => setWidget(null));
    refresh();
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [native]);

  function update(next: ReminderSettings) {
    setSettings(next);
    saveReminderSettings(next);
  }

  function setMode(mode: BackgroundMode) {
    if (mode === "custom" && !custom) {
      fileInput.current?.click();
      return;
    }
    update({ ...settings, backgroundMode: mode });
  }

  function onCropped(dataUrl: string) {
    setCropFile(null);
    if (!saveCustomBackground(dataUrl)) {
      setImageError(true);
      return;
    }
    setImageError(false);
    setCustom(loadCustomBackground());
    update({ ...settings, backgroundMode: "custom" });
  }

  function removeCustom() {
    clearCustomBackground();
    setCustom(null);
    update({ ...settings, backgroundMode: "auto" });
  }

  const radio = (mode: BackgroundMode, label: string) => (
    <label className="flex cursor-pointer items-center gap-2 text-[13px]" style={primaryText}>
      <input type="radio" name="reminder-background" checked={settings.backgroundMode === mode} onChange={() => setMode(mode)} style={{ accentColor: "var(--color-primary)" }} />
      {label}
    </label>
  );

  return (
    <div className="flex flex-1 flex-col pb-4" data-widget-settings="">
      <div className="dithar-sticky-header mt-1 flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label={t.back}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
          style={{ boxShadow: "inset 0 0 0 1.5px var(--color-gold)", background: "var(--color-surface)", ...primaryText }}
        >
          <BackIcon size={18} strokeWidth={1.8} />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-center text-[17px] font-bold" style={primaryText}>
          {t.widgetTitle}
        </h1>
        <div className="h-9 w-9 shrink-0" aria-hidden="true" />
      </div>

      {!native && (
        <p className="mt-3 text-[11.5px] leading-[1.6]" style={muted}>
          {t.webOnly}
        </p>
      )}

      <Card data-reminder-background="">
        <p className="text-[13.5px] font-semibold" style={primaryText}>
          {t.background}
        </p>
        {radio("auto", t.backgroundAuto)}
        {settings.backgroundMode === "auto" && (
          <p className="text-[11px] leading-[1.6]" style={muted}>
            {t.backgroundAutoHint}
          </p>
        )}
        {radio("fixed", t.backgroundFixed)}
        {settings.backgroundMode === "fixed" &&
          (["nature", "islamic"] as const).map((kind) => (
            <div key={kind}>
              <p className="mb-1 text-[11px] font-semibold" style={muted}>
                {kind === "nature" ? t.nature : t.islamic}
              </p>
              <div className="grid grid-cols-4 gap-2">
                {BACKGROUNDS.filter((b) => b.kind === kind).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    data-background={b.id}
                    aria-pressed={settings.fixedBackground === b.id}
                    onClick={() => update({ ...settings, backgroundMode: "fixed", fixedBackground: b.id })}
                    className="aspect-[9/16] overflow-hidden rounded-lg"
                    style={{ boxShadow: settings.fixedBackground === b.id ? "0 0 0 2.5px var(--color-gold)" : "0 0 0 1px var(--color-gold-soft)" }}
                  >
                    <img src={backgroundUrl(b.id)} alt="" loading="lazy" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          ))}
        {radio("custom", t.backgroundCustom)}
        {custom && settings.backgroundMode === "custom" && (
          <div className="flex items-center gap-3">
            <img src={custom.dataUrl} alt="" className="aspect-[9/16] w-16 rounded-lg object-cover" />
            <div className="flex flex-col gap-2">
              <button type="button" onClick={() => fileInput.current?.click()} className="rounded-full border px-3 py-1 text-[12px]" style={{ borderColor: "var(--color-gold)", ...primaryText }}>
                {t.changeImage}
              </button>
              <button type="button" onClick={removeCustom} className="rounded-full border px-3 py-1 text-[12px]" style={{ borderColor: "var(--color-gold-soft)", ...primaryText }}>
                {t.removeImage}
              </button>
            </div>
          </div>
        )}
        {!custom && (
          <button type="button" onClick={() => fileInput.current?.click()} className="flex items-center gap-2 self-start rounded-full border px-3 py-1.5 text-[12px]" style={{ borderColor: "var(--color-gold)", ...primaryText }}>
            <ImagePlus size={14} />
            {t.chooseImage}
          </button>
        )}
        {imageError && (
          <p className="text-[11.5px]" role="alert" style={{ color: "var(--color-primary)" }}>
            {t.imageTooLarge}
          </p>
        )}
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          className="hidden"
          data-background-file=""
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) setCropFile(file);
          }}
        />
      </Card>

      <Card data-widget-info="">
        <p className="text-[13.5px] font-semibold" style={primaryText}>
          {t.widgetTitle}
        </p>
        <p className="text-[11.5px] leading-[1.7]" style={muted}>
          {t.widgetExplain}
        </p>
        {widget && (
          <p className="text-[12px] font-medium" style={{ color: "var(--color-primary)" }}>
            {t.widgetCount(widget.count)}
          </p>
        )}
        {widget?.pinSupported && (
          <button
            type="button"
            onClick={() => void RemindersNative.requestPinWidget().catch(() => {})}
            className="self-start rounded-full border px-3 py-1.5 text-[12px] font-medium"
            style={{ borderColor: "var(--color-gold)", ...primaryText }}
          >
            {t.addWidget}
          </button>
        )}
      </Card>

      {cropFile && <BackgroundCropper file={cropFile} onCancel={() => setCropFile(null)} onSave={onCropped} />}
    </div>
  );
}
