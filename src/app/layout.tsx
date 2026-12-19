import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import Script from "next/script";
import { Outfit, Syne } from "next/font/google";
import { SiteFooter } from "@/components/site-footer";
import { getAdmin } from "@/lib/admin";
import { BRAND } from "@/lib/brand";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-body",
  subsets: ["latin"],
});

const syne = Syne({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  applicationName: BRAND.name,
  title: {
    default: BRAND.title,
    template: "%s · Jogo",
  },
  description: BRAND.description,
  openGraph: {
    type: "website",
    siteName: BRAND.name,
    title: BRAND.title,
    description: BRAND.description,
  },
  twitter: {
    card: "summary_large_image",
    title: BRAND.title,
    description: BRAND.description,
  },
  appleWebApp: {
    capable: true,
    title: BRAND.name,
    statusBarStyle: "black-translucent",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: BRAND.background,
  colorScheme: "dark light",
  viewportFit: "cover",
};

const themeBootScript = `(function(){try{var m=document.cookie.match(/(?:^|; )${THEME_COOKIE}=([^;]+)/);var t=m?decodeURIComponent(m[1]):"neon";if(t!=="neon"&&t!=="light"&&t!=="dark")t="neon";document.documentElement.setAttribute("data-theme",t);}catch(e){document.documentElement.setAttribute("data-theme","neon");}})();`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const theme = parseTheme(cookieStore.get(THEME_COOKIE)?.value);
  // The footer's Admin link. A failed lookup just hides it.
  const admin = await getAdmin().catch(() => null);

  return (
    <html
      lang="en"
      data-theme={theme}
      className={`${outfit.variable} ${syne.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <Script id="jogo-theme-boot" strategy="beforeInteractive">
          {themeBootScript}
        </Script>
        {children}
        <SiteFooter isAdmin={!!admin} />
      </body>
    </html>
  );
}
