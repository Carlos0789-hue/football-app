// Writes the app's settings from site.json, so the website address is set in one place.
// FUTERO_SITE overrides it for test builds, e.g. FUTERO_SITE=http://localhost:3000.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const root = new URL("..", import.meta.url);
const { site } = JSON.parse(readFileSync(new URL("site.json", root), "utf8"));
const url = process.env.FUTERO_SITE || site;
const config = {
  appId: "com.futero.app",
  appName: "Futero",
  webDir: "www",
  appendUserAgent: "FuteroApp",
  backgroundColor: "#050c1c",
  zoomEnabled: false,
  server: { url, errorPath: "offline.html", ...(url.startsWith("http:") ? { cleartext: true } : {}) },
  ios: { contentInset: "never", scheme: "Futero" },
  plugins: {
    // The website hides the splash as soon as it is ready; this is the longest it can stay.
    SplashScreen: { launchAutoHide: true, launchShowDuration: 4000, backgroundColor: "#050c1c", showSpinner: false },
    SystemBars: { insetsHandling: "native", initialViewportFitValueHint: "cover", style: "DARK" },
  },
};
writeFileSync(new URL("capacitor.config.json", root), JSON.stringify(config, null, 2) + "\n");
mkdirSync(new URL("www/", root), { recursive: true });
writeFileSync(new URL("www/index.html", root), '<!doctype html><meta charset="utf-8"><title>Futero</title><body style="background:#050c1c">\n');
writeFileSync(new URL("www/offline.html", root), readFileSync(new URL("offline.src.html", root), "utf8").replace("__SITE__", url));
console.log("App opens", url);
