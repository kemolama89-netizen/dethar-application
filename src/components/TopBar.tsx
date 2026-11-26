import { LanguageControl } from "./LanguageControl";
import { ExitAppButton } from "./ExitAppButton";
import { SearchButton } from "./SearchButton";

// DOM order intentionally puts LanguageControl first: the first flex
// child sits at the inline-start, which is the visual right in Arabic
// (dir="rtl", matching the approved reference) and mirrors to the visual
// left automatically in English (dir="ltr") — handled by the browser via
// `dir`, not by conditionally reordering these two elements.
//
// `showExitButton` is opt-in and defaults to unset — every existing call
// site (every screen except Home) renders the exact same markup as
// before, untouched. Only App.tsx's HomeScreen passes it, per the "exit
// button on the main screen only" requirement — grouped with
// LanguageControl at the start, the exit button at the end.
//
// `onOpenSearch` (Home only, too) adds the global-search button beside the exit button.
export function TopBar({ showExitButton = false, onOpenSearch }: { showExitButton?: boolean; onOpenSearch?: () => void }) {
  return (
    <div className="flex items-center justify-between">
      <LanguageControl />
      {(onOpenSearch || showExitButton) && (
        <div className="flex items-center gap-4">
          {onOpenSearch && <SearchButton onClick={onOpenSearch} />}
          {showExitButton && <ExitAppButton />}
        </div>
      )}
    </div>
  );
}
