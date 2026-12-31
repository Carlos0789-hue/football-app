import type { Metadata, Viewport } from "next";
import { Archivo, Barlow, Saira, Sofia_Sans } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import { BetSlip } from "@/components/BetSlip";
import { WinCelebration } from "@/components/gems/WinCelebration";
import { BottomNav } from "@/components/BottomNav";
import { NativeApp } from "@/components/NativeApp";
import { StoreProvider } from "@/state/store";

// Lettering from Carl's home design: Barlow for headings, Sofia Sans for text, Saira for PLAY.
const sofia = Sofia_Sans({ variable: "--font-sofia", subsets: ["latin", "latin-ext"], style: ["normal", "italic"] });
const barlow = Barlow({ variable: "--font-barlow", subsets: ["latin", "latin-ext"], style: "italic", weight: ["700", "800"] });
const saira = Saira({ variable: "--font-saira", subsets: ["latin"], style: "italic", axes: ["wdth"] });
// Names and numbers on jerseys and cards.
const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin", "latin-ext"], axes: ["wdth"] });

export const metadata: Metadata = {
  title: { default: "Futero", template: "%s · Futero" },
  description: "Football with your friends: predictions, rivalries, communities and leaderboards. No real money.",
  applicationName: "Futero",
  appleWebApp: { capable: true, title: "Futero", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#050c1c",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="blue" className={`${sofia.variable} ${barlow.variable} ${saira.variable} ${archivo.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <StoreProvider>
          <main className="flex-1 pb-[calc(9rem+env(safe-area-inset-bottom))]">{children}</main>
          <Suspense fallback={null}>
            <BetSlip />
          </Suspense>
          <BottomNav />
          <WinCelebration />
          <NativeApp />
        </StoreProvider>
      </body>
    </html>
  );
}
