import "@/index.css";
import "@/App.css";
import "@/styles/dobook-ui.css";
import ClientShell from "@/app/ClientShell";
import SpeedInsightsClient from "@/components/app/SpeedInsightsClient";
import { Analytics } from "@vercel/analytics/next";
import ThemeModeSync from "@/components/app/ThemeModeSync";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import localFont from "next/font/local";
import { cn } from "@/lib/utils";
import { THEME_BOOT_SCRIPT } from "@/lib/themeMode";

// Font files live in the repo (src/app/fonts, Latin variable woff2 from
// Google Fonts, SIL OFL). next/font/google downloads them at build time, and
// a bad reply from Google crashed the Vercel build (14 Dec 2026), so builds
// no longer depend on Google being reachable.
const inter = localFont({
  src: "./fonts/inter-latin-var.woff2",
  weight: "100 900",
  variable: "--font-sans",
  display: "swap",
});
const manrope = localFont({
  src: "./fonts/manrope-latin-var.woff2",
  weight: "200 800",
  variable: "--font-display",
  display: "swap",
});

function siteUrl() {
  try {
    return new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://www.do-book.com");
  } catch {
    return new URL("https://www.do-book.com");
  }
}

export const metadata = {
  metadataBase: siteUrl(),
  title: "DoBook",
  description: "DoBook web app",
  manifest: "/site.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export default function RootLayout({ children }) {
  return (
    // suppressHydrationWarning: the boot script sets the theme class/attributes
    // on <html> before React hydrates.
    <html lang="en" className={cn("font-sans", inter.variable, manrope.variable)} suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>
        <TooltipProvider>
          <ClientShell>{children}</ClientShell>
          <Toaster />
        </TooltipProvider>
        <ThemeModeSync />
        <SpeedInsightsClient />
        {process.env.NODE_ENV === "production" && process.env.VERCEL === "1" ? (
          <Analytics />
        ) : null}
      </body>
    </html>
  );
}
