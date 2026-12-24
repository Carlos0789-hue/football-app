import type { Metadata, Viewport } from "next";
import { Archivo, Inter } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import { BetSlip } from "@/components/BetSlip";
import { WinCelebration } from "@/components/gems/WinCelebration";
import { BottomNav } from "@/components/BottomNav";
import { StoreProvider } from "@/state/store";

const inter = Inter({ variable: "--font-inter", subsets: ["latin", "latin-ext"] });
const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin", "latin-ext"], axes: ["wdth"] });

export const metadata: Metadata = {
  title: { default: "Futero", template: "%s · Futero" },
  description: "Football with your friends: predictions, rivalries, communities and leaderboards. No real money.",
  applicationName: "Futero",
  appleWebApp: { capable: true, title: "Futero", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#0b0b0c",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${archivo.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <StoreProvider>
          <main className="flex-1 pb-[calc(9rem+env(safe-area-inset-bottom))]">{children}</main>
          <Suspense fallback={null}>
            <BetSlip />
          </Suspense>
          <BottomNav />
          <WinCelebration />
        </StoreProvider>
      </body>
    </html>
  );
}
