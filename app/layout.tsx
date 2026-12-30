import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { BRAND_COLOR } from "@/lib/brand";
import { LAUNCH_SCREENS } from "@/lib/launchScreens";
import { SITE_URL } from "@/lib/siteLinks";
import { NO_FLASH_THEME_SCRIPT } from "@/lib/theme";
import NotificationFallbackTrigger from "@/components/NotificationFallbackTrigger";
import "./globals.css";

export const metadata: Metadata = {
  // Link previews need a full address for their picture (opengraph-image.png).
  metadataBase: new URL(SITE_URL),
  title: "Outlay — Track expenses in seconds",
  description: "A free, open-source expense tracker. Fast mobile entry, budgets, reports, and offline support.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: "/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    // Not "black-translucent": that draws the page under the clock, and our headers leave no room for it.
    statusBarStyle: "default",
    title: "Outlay",
    startupImage: LAUNCH_SCREENS.map(({ url, media }) => ({ url, media })),
  },
  // iPhones ignore the launch screens without this older name; `capable` above only sends the new one.
  other: { "apple-mobile-web-app-capable": "yes" },
  openGraph: {
    title: "Outlay — Track expenses in seconds",
    description: "A free, open-source expense tracker. Fast mobile entry, budgets, reports, and offline support.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Outlay — Track expenses in seconds",
    description: "A free, open-source expense tracker. Fast mobile entry, budgets, reports, and offline support.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: BRAND_COLOR,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Server-rendered <script> in a Server Component: React 19 hoists this into
            the streamed HTML's <head> and runs it before hydration, so the correct
            theme class is set before first paint without going through next/script's
            client-side injection (which triggers React 19's script-tag warning). */}
        <script
          id="theme-script"
          dangerouslySetInnerHTML={{ __html: NO_FLASH_THEME_SCRIPT }}
        />
      </head>
      <body className="antialiased" suppressHydrationWarning>
        {children}
        <NotificationFallbackTrigger />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
