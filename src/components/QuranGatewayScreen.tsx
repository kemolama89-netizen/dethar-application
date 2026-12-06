// «المصحف» (Phase 2, 2026-12-04): a full screen with two doors of equal size and opposite tone —
// «قراءة القرآن» (navy; where reading continues) and «الحفظ والمراجعة» (ivory, gold ring; where the
// journey stands). It is a real screen in the navigation stack: Back returns Home, and the reader's
// Back returns here. The reader itself is unchanged; search results, the daily-reading notification
// and the guided tour still open it directly.
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DeviceFrame } from "./DeviceFrame";
import { AppShell } from "./AppShell";
import { BottomNav } from "./BottomNav";
import { useLanguage } from "../theme/LanguageContext";
import { hifzLabels } from "../data/hifzLabels";
import { hifzMethods } from "../data/hifzMethods";
import { loadQuranPosition } from "../lib/quranReading";
import { arabicDigits, pageOf, surahMeta } from "../lib/quranMeta";
import { hifzOnboardingStage, loadHifzOnboarding } from "../lib/hifzOnboarding";
import { loadHifzMethod } from "../lib/hifzMethod";

type Lang = "ar" | "en";

/** Where the reader will open: the saved reading position, or the Mushaf's beginning. */
function readingWhere(language: Lang): { surah: string | null; line: string } {
  const t = hifzLabels[language];
  const position = loadQuranPosition();
  const meta = position ? surahMeta(position.surah) : undefined;
  const page = position ? pageOf(position.surah, position.ayah) : null;
  if (!position || !meta || page === null) return { surah: null, line: t.readFromStart };
  const surah = language === "ar" ? `سورة ${meta.nameAr}` : meta.nameTranslit;
  return { surah, line: language === "ar" ? `الصفحة ${arabicDigits(page)}` : `page ${page}` };
}

/** One line on where the memorization journey stands. */
function hifzStageLine(language: Lang): string {
  const t = hifzLabels[language];
  const stage = hifzOnboardingStage(loadHifzOnboarding());
  if (stage === "not-started") return t.hifzNew;
  if (stage === "in-progress") return t.hifzResume;
  const method = loadHifzMethod().current;
  return method ? t.hifzMethod(hifzMethods[language][method].name) : t.hifzDone;
}

export function QuranGatewayScreen({ onBack, onRead, onHifz, onNavigate }: { onBack: () => void; onRead: () => void; onHifz: () => void; onNavigate: (key: string) => void }) {
  const { language, dir } = useLanguage();
  const t = hifzLabels[language];
  const where = readingWhere(language);
  const Back = dir === "rtl" ? ChevronRight : ChevronLeft;
  const Forward = dir === "rtl" ? ChevronLeft : ChevronRight;
  const door = "relative flex min-h-[176px] max-h-[310px] flex-1 flex-col overflow-hidden rounded-[var(--card-radius,24px)] text-start";
  // Each door's photograph (public/quran-gateway, licensed — see its README) fills its upper part
  // and fades into the door's own colour, so the title below always sits on a plain ground.
  const art = (file: string, fade: string, position: string) => (
    <span aria-hidden="true" className="relative block min-h-[72px] flex-1 overflow-hidden" data-quran-gateway-art={file}>
      <img src={`${import.meta.env.BASE_URL}quran-gateway/${file}`} alt="" draggable={false} decoding="async" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: position }} />
      <span className="absolute inset-x-0 bottom-0 h-[38%]" style={{ background: `linear-gradient(to bottom, transparent, ${fade})` }} />
    </span>
  );

  return (
    <DeviceFrame>
      <AppShell>
        <div className="flex flex-1 flex-col" data-quran-gateway="">
          <div className="mt-1 flex items-center gap-2">
            <button type="button" onClick={onBack} aria-label={t.back} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full" style={{ border: "1px solid var(--color-gold)", color: "var(--color-text-primary)" }} data-quran-gateway-back="">
              <Back size={19} strokeWidth={1.8} aria-hidden="true" />
            </button>
            <h1 className="min-w-0 flex-1 text-center text-[20px] font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--color-text-primary)" }}>
              {t.gatewayTitle}
            </h1>
            <div className="h-11 w-11 shrink-0" aria-hidden="true" />
          </div>

          <div className="mx-auto mt-4 flex w-full max-w-md flex-1 flex-col justify-center gap-3.5 pb-3">
            <button type="button" onClick={onRead} className={door} style={{ background: "var(--color-primary)", color: "var(--color-primary-contrast)" }} data-quran-gateway-read="">
              {art("reading.webp", "var(--color-primary)", "50% 70%")}
              <span className="flex items-end justify-between gap-3 px-5 pb-4 pt-1">
                <span className="min-w-0">
                  <span className="block text-[25px] font-bold leading-snug" style={{ fontFamily: "var(--font-display)" }}>
                    {t.read}
                  </span>
                  <span className="mt-1 block text-[14px] leading-snug" style={{ opacity: 0.82 }} data-quran-gateway-where="">
                    {where.surah ? (
                      <>
                        {language === "ar" ? "تابع من " : "Continue from "}
                        <span className="font-bold" style={{ color: "var(--color-gold-on-primary)" }}>{where.surah}</span>
                        {language === "ar" ? "، " : ", "}
                        <span className="whitespace-nowrap">{where.line}</span>
                      </>
                    ) : (
                      where.line
                    )}
                  </span>
                </span>
                <Forward size={20} strokeWidth={1.8} className="shrink-0" style={{ color: "var(--color-gold-on-primary)" }} aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              onClick={onHifz}
              className={door}
              style={{ background: "color-mix(in srgb, var(--color-surface) 84%, var(--color-gold))", boxShadow: "inset 0 0 0 1.5px var(--color-gold), 0 10px 24px -18px rgba(var(--color-shadow-rgb), 0.5)", color: "var(--color-text-primary)" }}
              data-quran-gateway-hifz={hifzOnboardingStage(loadHifzOnboarding())}
            >
              {art("hifz.webp", "color-mix(in srgb, var(--color-surface) 84%, var(--color-gold))", "40% 40%")}
              <span className="flex items-end justify-between gap-3 px-5 pb-4 pt-1">
                <span className="min-w-0">
                  <span className="block text-[25px] font-bold leading-snug" style={{ fontFamily: "var(--font-display)" }}>
                    {t.hifz}
                  </span>
                  <span className="mt-1 block text-[14px] leading-snug" style={{ color: "var(--color-text-muted)" }} data-quran-gateway-stage="">
                    {hifzStageLine(language)}
                  </span>
                </span>
                <Forward size={20} strokeWidth={1.8} className="shrink-0" style={{ color: "var(--color-gold)" }} aria-hidden="true" />
              </span>
            </button>
          </div>
        </div>
        <BottomNav className="mt-1" activeKey="quran" onSelect={onNavigate} />
      </AppShell>
    </DeviceFrame>
  );
}
