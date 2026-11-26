// The installed app's own version, as Android reports it (versionName and versionCode from
// android/app/build.gradle, read at run time through @capacitor/app) — never a number written into
// the web code. The web build has no app version of its own, so it gets null and shows none.
import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";

export async function loadAppVersion(): Promise<string | null> {
  if (!Capacitor.isNativePlatform()) return null;
  try {
    const info = await App.getInfo();
    if (!info.version) return null;
    return info.build && info.build !== info.version ? `${info.version} (${info.build})` : info.version;
  } catch {
    return null;
  }
}
