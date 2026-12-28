import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/noto-sans-devanagari";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import { ThemeProvider } from "@pharmora/ui";
export const metadata = {
  title: process.env.NEXT_PUBLIC_APP_NAME,
  description: "The Digital Era of Pharmacy.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL!),
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider attribute="class" defaultTheme="system">
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
