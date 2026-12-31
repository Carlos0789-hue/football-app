/**
 * The iPhone and Android apps show this website inside a native shell (see /mobile).
 * The shell adds window.Capacitor; in a normal browser it's missing and all of this does nothing.
 */
interface Shell {
  getPlatform(): "ios" | "android" | "web";
  nativePromise?(plugin: string, method: string, options?: object): Promise<unknown>;
  addListener?(plugin: string, event: string, callback: (data: { canGoBack?: boolean }) => void): { remove(): void };
}

function shell(): Shell | null {
  const cap = typeof window === "undefined" ? undefined : (window as unknown as { Capacitor?: Shell }).Capacitor;
  return cap && cap.getPlatform() !== "web" ? cap : null;
}

export const appPlatform = (): "ios" | "android" | null => (shell()?.getPlatform() as "ios" | "android" | undefined) ?? null;

export async function callApp(plugin: "App" | "Share" | "Haptics" | "SplashScreen", method: string, options: object = {}): Promise<unknown> {
  return shell()?.nativePromise?.(plugin, method, options);
}

/** Android's back button or gesture. Returns a function that stops listening. */
export function onAppBack(handler: (canGoBack: boolean) => void): () => void {
  const listener = shell()?.addListener?.("App", "backButton", (d) => handler(!!d.canGoBack));
  return () => listener?.remove();
}
