import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Analytics from "./Analytics";
import { installPromptEnabled } from "@/lib/flags";
import { InstallPrompt } from "@/modules/session/components/InstallPrompt";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "WTW — What To Watch",
  description: "AI-powered film and TV recommendations that actually know you.",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png", // iOS ignores manifest icons — needs this link
  },
  // Renders <meta name="google-site-verification" content="…"> on every page,
  // including the public homepage Google fetches to verify the app.
  verification: {
    google: "hFIgijC7YgPtriU1TbH0iquvIFujxYm3X6LsEdoQ3pY",
  },
};

export const viewport: Viewport = {
  themeColor: "#0a0a0a",
  // Lets the page see the system bars as env(safe-area-inset-*) so it can pad
  // itself clear of them. Without it, Android's edge-to-edge PWAs drew the
  // bottom of the app under the navigation bar (reported 2026-10-16).
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.variable} font-sans`}>
        {/* Write the browser's UTC offset so the server can render
            time-of-day-aware greetings on the next request. Browser semantics
            (minutes behind UTC). 1-year cookie; refreshed every load. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `document.cookie='tz_offset='+new Date().getTimezoneOffset()+'; path=/; max-age=31536000; samesite=lax';`,
          }}
        />
        {/* INSTALL_PROMPT: hold Chrome's install offer for our own sheet
            (src/modules/session/install.ts). It can fire before the app
            hydrates, so it is caught here. Hashed in middleware.ts. */}
        {installPromptEnabled() && (
          <script
            dangerouslySetInnerHTML={{
              __html: `window.__WTW_BIP=null;addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__WTW_BIP=e;dispatchEvent(new Event("wtw:installable"))});`,
            }}
          />
        )}
        {/* next-pwa is disabled in dev, but a SW from a prior production build
            can linger in the browser and serve stale HTML. Tear it down on
            every dev page load. */}
        {process.env.NODE_ENV === "development" && (
          <script
            dangerouslySetInnerHTML={{
              __html: `if('serviceWorker' in navigator){navigator.serviceWorker.getRegistrations().then(rs=>rs.forEach(r=>r.unregister()));}`,
            }}
          />
        )}
        {children}
        {/* Every page, signed in or not: a new visitor lands on the public home page. */}
        {installPromptEnabled() && <InstallPrompt />}
        <Analytics />
      </body>
    </html>
  );
}
