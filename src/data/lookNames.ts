// The four looks' display names — shown on the look tiles (LookCustomizer.tsx)
// and as the Appearance row's current value in the Settings menu.
import type { LookId } from "../theme/looks";

export const LOOK_NAMES: Record<"ar" | "en", Record<LookId, string>> = {
  ar: { classic: "كلاسيكي", night: "ليلي", nature: "طبيعة", sunset: "غروب" },
  en: { classic: "Classic", night: "Night", nature: "Nature", sunset: "Modern Sunset" },
};
