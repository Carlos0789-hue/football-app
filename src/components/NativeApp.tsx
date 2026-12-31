"use client";

import { useEffect } from "react";
import { appPlatform, callApp, onAppBack } from "@/lib/native";

/** Makes the website behave like an app inside the iPhone and Android apps. Draws nothing and does nothing in a browser. */
export function NativeApp() {
  useEffect(() => {
    const platform = appPlatform();
    if (!platform) return;
    document.documentElement.dataset.app = platform;
    void callApp("SplashScreen", "hide", { fadeOutDuration: 200 }).catch(() => {});

    // Android's web view has no share sheet of its own, so buttons that use navigator.share get the phone's.
    if (!navigator.share)
      Object.defineProperty(navigator, "share", {
        configurable: true,
        value: (d: ShareData) => callApp("Share", "share", { title: d.title, text: d.text, url: d.url }),
      });

    // A light tap for the main buttons.
    const tap = (e: Event) => {
      if ((e.target as Element | null)?.closest?.(".pressable, .hm a, .hm button, .tabs a")) void callApp("Haptics", "impact", { style: "LIGHT" }).catch(() => {});
    };
    document.addEventListener("click", tap, { capture: true, passive: true });

    // Back closes an open panel first, then goes back a page, then leaves the app.
    const stop = onAppBack((canGoBack) => {
      const close = [...document.querySelectorAll<HTMLElement>('[role="dialog"] [aria-label="Close"]')].at(-1);
      if (close) close.click();
      else if (canGoBack && location.pathname !== "/") history.back();
      else void callApp("App", "minimizeApp");
    });
    return () => {
      document.removeEventListener("click", tap, { capture: true });
      stop();
    };
  }, []);
  return null;
}
