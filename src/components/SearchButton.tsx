import { Search } from "lucide-react";
import { useLanguage } from "../theme/LanguageContext";
import { globalSearchLabels } from "../data/globalSearchLabels";

// Home's search control (TopBar's `onOpenSearch` slot): the same circular, gold-bordered look as the
// exit button beside it (ExitAppButton.tsx), so the row reads as one set of controls.
export function SearchButton({ onClick }: { onClick: () => void }) {
  const { language } = useLanguage();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={globalSearchLabels[language].open}
      className="dithar-glass flex h-12 w-12 items-center justify-center rounded-full border-2 transition-transform active:scale-95"
      style={{ borderColor: "var(--color-gold)", background: "var(--color-surface)", color: "var(--color-primary)" }}
      data-open-global-search=""
    >
      <Search size={20} strokeWidth={1.7} />
    </button>
  );
}
