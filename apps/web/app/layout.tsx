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
import { ThemeProvider } from "@pharmora/ui";
export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#4169E1",
};
export const metadata = {
  manifest: "/manifest.webmanifest",
  icons: { apple: "/apple-touch-icon.png", icon: "/pharmora-192.png" },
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
            {children}
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
