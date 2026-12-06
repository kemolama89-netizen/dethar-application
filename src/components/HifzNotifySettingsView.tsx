import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { App } from "@capacitor/app";
import { useLanguage } from "../theme/LanguageContext";
import { hifzNotifyLabels } from "../data/hifzNotifyLabels";
import { buildHifzNotices, loadHifzSources } from "../lib/hifzNotify";
import { subscribeHifzChanges } from "../lib/hifzChanges";
import { loadHifzNotifySettings, saveHifzNotifySettings } from "../lib/hifzNotifySettings";
import type { HifzNotifySettings } from "../lib/hifzNotifySettings";
import { HifzNotifyNative, isHifzNotifyNativeAvailable } from "../lib/hifzNotifyNative";
import type { HifzNotice, HifzNotifyStatus } from "../lib/hifzNotifyNative";

// Settings → تذكير الحفظ والمراجعة (Phase 4B, 2026-12-06): on/off and time of the Hifz daily reminder
// (lib/hifzNotify.ts), what the device allows, when it comes next and what it will name, and Android's
// limits said plainly. Laid out like the Qur'an Journey's notification page beside it.

const CARD = { borderColor: "var(--color-gold-soft)", background: "var(--color-surface)" };
const INPUT_STYLE = { borderColor: "var(--color-gold-soft)", background: "var(--color-surface)", color: "var(--color-text-primary)" };
const muted = { color: "var(--color-text-muted)" };
const primaryText = { color: "var(--color-text-primary)" };
const linkButton = { borderColor: "var(--color-gold)", ...primaryText };

function dateText(date: string, language: "ar" | "en"): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Intl.DateTimeFormat(language === "ar" ? "ar-EG" : "en-GB", { weekday: "long", day: "numeric", month: "long" }).format(new Date(y, m - 1, d, 12));
}

function timeText(hhmm: string, language: "ar" | "en"): string {
  const [h, m] = hhmm.split(":").map(Number);
  return new Intl.DateTimeFormat(language === "ar" ? "ar-EG" : "en-GB", { hour: "numeric", minute: "2-digit" }).format(new Date(2000, 0, 1, h, m));
}

const localDate = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const localTime = (ms: number) => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

export function HifzNotifySettingsView({ onBack }: { onBack: () => void }) {
  const { language, dir } = useLanguage();
  const t = hifzNotifyLabels[language];
  const BackIcon = dir === "rtl" ? ChevronRight : ChevronLeft;
  const native = isHifzNotifyNativeAvailable();
  const [settings, setSettings] = useState<HifzNotifySettings>(() => loadHifzNotifySettings());
  const [status, setStatus] = useState<HifzNotifyStatus | null>(null);
  const [version, setVersion] = useState(0);

  // What the reminder will name: the same notices native receives, from the plan as it is now (read only).
  const { hasPlan, notices } = useMemo(() => {
    void version;
    const src = loadHifzSources();
    return { hasPlan: !!src.plan.settings && !!src.method, notices: buildHifzNotices(language, src) as HifzNotice[] };
  }, [language, version]);
  useEffect(() => subscribeHifzChanges(() => setVersion((v) => v + 1)), []);

  const refreshStatus = () => {
    if (!native) return;
    void HifzNotifyNative.getStatus().then(setStatus, () => {});
  };
  // After the switch or time changes, the sync re-arms first; read the status a moment later.
  useEffect(() => {
    if (!native) return;
    refreshStatus();
    const id = setTimeout(refreshStatus, 600);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [native, settings.enabled, settings.time]);
  // Back from Android's settings (notifications, "Alarms & reminders"): what the device allows now, shown
  // without leaving this page. Read again a moment later, after the app's own sync on return has re-armed.
  useEffect(() => {
    if (!native) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const handle = App.addListener("resume", () => {
      refreshStatus();
      clearTimeout(timer);
      timer = setTimeout(refreshStatus, 600);
    });
    return () => {
      clearTimeout(timer);
      void handle.then((h) => h.remove());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [native]);

  function update(next: HifzNotifySettings) {
    setSettings(next);
    saveHifzNotifySettings(next);
  }

  async function toggle() {
    if (!settings.enabled && native) {
      // Asked only on this explicit action (Android 13+); a refusal leaves the switch on with the warning below.
      await HifzNotifyNative.requestPermissions({ permissions: ["notifications"] }).catch(() => {});
    }
    update({ ...settings, enabled: !settings.enabled });
  }

  // On the web (preview only) as native would: a time already passed today waits for the next prepared day.
  const upcoming = notices.find((n) => n.date > localDate(Date.now()) || (n.date === localDate(Date.now()) && settings.time > localTime(Date.now())));
  const next = native ? (status?.nextAt ? { date: localDate(status.nextAt), time: localTime(status.nextAt) } : null) : upcoming ? { date: upcoming.date, time: settings.time } : null;
  const nextNotice = next ? notices.find((n) => n.date === next.date) : undefined;
  const preparedThrough = native ? status?.preparedThrough : notices.at(-1)?.date;

  return (
    <div className="flex flex-1 flex-col pb-4" data-hifz-notify-settings="">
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
          {t.settingsRow}
        </h1>
        <div className="h-9 w-9 shrink-0" aria-hidden="true" />
      </div>

      <div className="mt-4 flex flex-col gap-3 rounded-2xl border p-4" style={CARD}>
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[14px] font-semibold" style={primaryText}>
              {t.master}
            </p>
            <p className="mt-0.5 text-[11.5px]" style={muted}>
              {settings.enabled ? t.on : t.off}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.enabled}
            aria-label={t.master}
            data-hifz-notify-switch=""
            onClick={() => void toggle()}
            className="relative min-h-[44px] shrink-0 rounded-full border px-4 py-1.5 text-[12.5px] font-medium"
            style={{
              borderColor: settings.enabled ? "var(--color-gold)" : "var(--color-gold-soft)",
              background: settings.enabled ? "var(--color-primary)" : "var(--color-surface)",
              color: settings.enabled ? "var(--color-gold-on-primary)" : "var(--color-text-primary)",
            }}
          >
            {settings.enabled ? t.disable : t.enable}
          </button>
        </div>
        <p className="text-[11.5px] leading-[1.7]" style={muted}>
          {t.intro}
        </p>
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="hifz-notify-time" className="text-[13px]" style={primaryText}>
            {t.time}
          </label>
          <input
            id="hifz-notify-time"
            type="time"
            value={settings.time}
            onChange={(e) => e.target.value && update({ ...settings, time: e.target.value })}
            className="min-h-[44px] rounded-lg border px-2 py-1 text-[13px]"
            style={INPUT_STYLE}
            data-hifz-notify-time=""
          />
        </div>
        {!native && (
          <p className="text-[11.5px] leading-[1.6]" style={muted} data-hifz-notify-web="">
            {t.webOnly}
          </p>
        )}
      </div>

      {settings.enabled && (
        <div className="mt-3 flex flex-col gap-2 rounded-2xl border p-4" style={CARD} data-hifz-notify-status="">
          <p className="text-[13px] font-semibold" style={primaryText}>
            {t.status}
          </p>
          {!hasPlan ? (
            <p className="text-[12.5px] leading-[1.7]" style={primaryText} data-hifz-notify-no-plan="">
              {t.noPlan}
            </p>
          ) : (
            <>
              {next ? (
                <div data-hifz-notify-next={next.date}>
                  <p className="text-[12.5px] leading-[1.7]" style={primaryText}>
                    {t.next(dateText(next.date, language), timeText(next.time, language))}
                  </p>
                  {nextNotice && (
                    <p className="mt-1 whitespace-pre-line text-[12px] leading-[1.8]" style={muted} data-hifz-notify-preview="">
                      {nextNotice.body}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-[12.5px] leading-[1.7]" style={primaryText} data-hifz-notify-none="">
                  {t.noneScheduled}
                </p>
              )}
              {preparedThrough && (
                <p className="text-[11.5px] leading-[1.7]" style={muted} data-hifz-notify-prepared={preparedThrough}>
                  {t.prepared(dateText(preparedThrough, language))}
                </p>
              )}
            </>
          )}
          {native && status && (
            <div className="flex flex-col gap-2 border-t pt-2" style={{ borderColor: "var(--color-gold-soft)" }}>
              <p className="text-[11.5px] leading-[1.6]" style={primaryText} data-hifz-notify-permission={status.notifications ? "on" : "off"}>
                {status.notifications ? t.notificationsOn : t.notificationsOff}
              </p>
              {!status.notifications && (
                <button type="button" onClick={() => void HifzNotifyNative.openNotificationSettings().then(refreshStatus, () => {})} className="min-h-[44px] self-start rounded-full border px-3 py-1 text-[12px] font-medium" style={linkButton}>
                  {t.openNotificationSettings}
                </button>
              )}
              <p className="text-[11.5px] leading-[1.6]" style={primaryText} data-hifz-notify-exact={status.exact ? "on" : "off"}>
                {status.exact ? t.exactOn : t.exactOff}
              </p>
              {!status.exact && (
                <button type="button" onClick={() => void HifzNotifyNative.openExactAlarmSettings().then(refreshStatus, () => {})} className="min-h-[44px] self-start rounded-full border px-3 py-1 text-[12px] font-medium" style={linkButton}>
                  {t.openExactSettings}
                </button>
              )}
              {!status.batteryUnrestricted && (
                <p className="text-[11.5px] leading-[1.6]" style={muted} data-hifz-notify-battery="">
                  {t.battery}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-col gap-1.5 rounded-2xl border p-4" style={CARD} data-hifz-notify-limits="">
        <p className="text-[13px] font-semibold" style={primaryText}>
          {t.limitsTitle}
        </p>
        <ul className="flex list-disc flex-col gap-1 ps-4 text-[11.5px] leading-[1.7]" style={muted}>
          {t.limits.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
