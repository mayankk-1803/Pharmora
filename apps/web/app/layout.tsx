import { SessionMonitor } from "./session-monitor";
import { Suspense } from "react";
import { CurtainTransition } from "./transitions";
import { Feedback } from "./feedback";
import { headers } from "next/headers";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { Language } from "../i18n/language";
import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/noto-sans-devanagari";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import "./effects.css";
import { ThemeProvider } from "@pharmora/ui";
import { Interactions } from "./interactions";
export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#713B85" },
    { media: "(prefers-color-scheme: dark)", color: "#24172E" },
  ],
};
export const metadata = {
  manifest: "/manifest.webmanifest",
  icons: {
    apple: "/apple-touch-icon.png?v=plum",
    icon: [
      { url: "/pharmora-192.png?v=plum", sizes: "192x192", type: "image/png" },
    ],
    shortcut: "/favicon.ico?v=plum",
  },
  appleWebApp: { capable: true, title: "Pharmora", statusBarStyle: "default" },
  title: process.env.NEXT_PUBLIC_APP_NAME,
  description: "The Digital Era of Pharmacy.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL!),
};
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang={await getLocale()} suppressHydrationWarning>
      <body>
        <ThemeProvider
          nonce={(await headers()).get("x-nonce") ?? undefined}
          attribute="class"
          defaultTheme="system"
        >
          <NextIntlClientProvider>
            <Language />
            <Feedback />
            <Interactions />
            <CurtainTransition />
            <Suspense fallback={null}>
              <SessionMonitor />
            </Suspense>
            {children}
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
