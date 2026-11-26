import { useEffect, useState } from "react";
import { BarChart3, BellRing, BookOpen, ChevronLeft, ChevronRight, LayoutGrid, LifeBuoy, ListChecks, Mail, Palette, Volume2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useLanguage } from "../theme/LanguageContext";
import { useTheme } from "../theme/ThemeContext";
import { labels } from "../data/content";
import { aboutLabels, ABOUT_FEATURES } from "../data/aboutLabels";
import type { AboutFeature } from "../data/aboutLabels";
import { introFilmLabels } from "../data/introFilmLabels";
import { contactLabels } from "../data/contactLabels";
import { appTourLabels } from "../data/onboardingLabels";
import { CONTACT_EMAIL } from "../lib/contactMessage";
import { loadAppVersion } from "../lib/appVersion";
import { TasbihBeadsIcon } from "../icons/CustomIcons";

// Settings → عن دِثار: what DITHAR is, what it does and how to reach its support — only what is verified
// in the app itself. The tagline and every feature line are the intro film's approved words; the version
// is the installed Android app's own (none on the web); the support address is the one the Contact page
// already shows and sends to. No privacy policy, terms, developer or copyright line: none exists to link.
// The disclaimer (data/aboutLabels.ts) states DITHAR's approach only — it claims no legal immunity and
// stands in for no permission or licence.

const FEATURE_ICONS: Record<AboutFeature, LucideIcon | typeof TasbihBeadsIcon> = {
  prayer: BellRing,
  quran: BookOpen,
  written: ListChecks,
  audio: Volume2,
  tasbeeh: TasbihBeadsIcon,
  widget: LayoutGrid,
  stats: BarChart3,
  looks: Palette,
};
// The intro film's caption for each feature, word for word.
const FEATURE_CAPTION: Record<AboutFeature, keyof (typeof introFilmLabels)["ar"]["captions"]> = {
  prayer: "prayer",
  quran: "quran",
  written: "written",
  audio: "audio",
  tasbeeh: "tasbeeh",
  widget: "widget",
  stats: "stats",
  looks: "looks",
};
// The logo artwork's wordmark share, as on Home (BrandLogo.tsx), so the Night look golds it the same way.
const WORDMARK_SHARE: Record<string, string> = { ar: "33%", en: "27%" };

export function AboutView({ onBack, onOpen }: { onBack: () => void; onOpen: (view: "contact" | "guide") => void }) {
  const { language, dir } = useLanguage();
  const { logoSrc } = useTheme();
  const t = aboutLabels[language];
  const film = introFilmLabels[language];
  const BackIcon = dir === "rtl" ? ChevronRight : ChevronLeft;
  const Forward = dir === "rtl" ? ChevronLeft : ChevronRight;
  const [version, setVersion] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void loadAppVersion().then((v) => live && setVersion(v));
    return () => {
      live = false;
    };
  }, []);

  const card = { borderColor: "var(--color-gold-soft)", background: "var(--color-surface)" };
  const sectionTitle = (text: string) => (
    <h2 className="flex items-center gap-3 px-1 text-[16px] font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
      {text}
      <span aria-hidden="true" className="h-px flex-1" style={{ background: "var(--color-gold-soft)" }} />
    </h2>
  );
  const linkRow = (icon: LucideIcon, title: string, hint: string, onClick: () => void, key: string, hintDir?: "ltr") => {
    const Icon = icon;
    return (
      <button type="button" onClick={onClick} className="flex min-h-[56px] w-full items-center gap-3 px-4 py-2.5 text-start" data-about-link={key}>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full" style={{ background: "var(--color-gold-soft)", color: "var(--color-primary)" }}>
          <Icon size={16} strokeWidth={1.8} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-semibold" style={{ color: "var(--color-text-primary)" }}>
            {title}
          </span>
          {/* An address reads left to right, but sits on the row's own side (right in Arabic). */}
          <span dir={hintDir} className="block text-[12px]" style={{ color: "var(--color-text-muted)", textAlign: dir === "rtl" ? "right" : "left" }}>
            {hint}
          </span>
        </span>
        <Forward size={16} strokeWidth={1.8} className="shrink-0" style={{ color: "var(--color-text-muted)" }} />
      </button>
    );
  };

  return (
    <div className="flex flex-1 flex-col pb-4" data-about="">
      <div className="dithar-sticky-header mt-1 flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label={t.back}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
          style={{ boxShadow: "inset 0 0 0 1.5px var(--color-gold)", background: "var(--color-surface)", color: "var(--color-text-primary)" }}
        >
          <BackIcon size={18} strokeWidth={1.8} />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-center text-[17px] font-bold" style={{ color: "var(--color-text-primary)" }}>
          {t.title}
        </h1>
        <div className="h-9 w-9 shrink-0" aria-hidden="true" />
      </div>

      <div className="mt-4 flex flex-col items-center gap-2 px-2 text-center">
        <span className="dithar-logo-art" style={{ maxWidth: "46%", ["--dithar-logo-cut" as string]: WORDMARK_SHARE[language] }}>
          <img src={logoSrc} alt={labels[language].appName} className="dithar-logo-art__image object-contain" style={{ height: 116 }} decoding="async" />
          <img src={logoSrc} alt="" aria-hidden="true" className="dithar-logo-art__word object-contain" decoding="async" />
        </span>
        <p className="text-[19px] font-bold leading-snug" style={{ fontFamily: "var(--font-display)", color: "var(--color-primary)" }} data-about-tagline="">
          {film.tagline}
        </p>
        <p className="max-w-[34ch] text-[13.5px] leading-[1.9]" style={{ color: "var(--color-text-muted)" }} data-about-intro="">
          {t.intro}
        </p>
        {version && (
          <p className="rounded-full px-3 py-1 text-[11.5px] font-semibold tabular-nums" style={{ boxShadow: "inset 0 0 0 1px var(--color-gold-soft)", color: "var(--color-text-muted)" }} data-about-version="">
            <span dir="ltr">{t.version(version)}</span>
          </p>
        )}
      </div>

      <section className="mt-6 flex flex-col gap-2" data-about-features="">
        {sectionTitle(t.featuresTitle)}
        <ul className="flex flex-col divide-y divide-(--color-gold-soft) overflow-hidden rounded-2xl border" style={card}>
          {ABOUT_FEATURES.map((f) => {
            const Icon = FEATURE_ICONS[f];
            return (
              <li key={f} className="flex items-start gap-3 px-4 py-3" data-about-feature={f}>
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full" style={{ background: "var(--color-gold-soft)", color: "var(--color-primary)" }}>
                  <Icon size={16} strokeWidth={1.8} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold" style={{ color: "var(--color-text-primary)" }}>
                    {t.features[f]}
                  </span>
                  <span className="block text-[12.5px] leading-[1.75]" style={{ color: "var(--color-text-muted)" }}>
                    {film.captions[FEATURE_CAPTION[f]]}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-6 flex flex-col gap-2" data-about-disclaimer="">
        {sectionTitle(t.disclaimerTitle)}
        <div className="flex flex-col gap-2.5 rounded-2xl border px-4 py-3.5" style={card}>
          {t.disclaimer.map((paragraph, i) => (
            <p key={i} className="text-[13px] leading-[1.9]" style={{ color: "var(--color-text-primary)" }}>
              {paragraph}
            </p>
          ))}
          <p className="flex flex-wrap items-baseline gap-x-1.5 text-[13px] leading-[1.9]" style={{ color: "var(--color-text-muted)" }}>
            {t.reportTo}
            <span dir="ltr" className="select-all font-semibold" style={{ color: "var(--color-primary)" }} data-about-email="">
              {CONTACT_EMAIL}
            </span>
          </p>
        </div>
      </section>

      <section className="mt-6 flex flex-col gap-2" data-about-help="">
        {sectionTitle(t.helpTitle)}
        <div className="flex flex-col divide-y divide-(--color-gold-soft) overflow-hidden rounded-2xl border" style={card}>
          {linkRow(Mail, contactLabels[language].row, CONTACT_EMAIL, () => onOpen("contact"), "contact", "ltr")}
          {linkRow(LifeBuoy, appTourLabels[language].guide, appTourLabels[language].guideHint, () => onOpen("guide"), "guide")}
        </div>
      </section>
    </div>
  );
}
