import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { CSSProperties } from "react";
import { headers } from "next/headers";
import { connection } from "next/server";
import { getSettings, EMPTY_SETTINGS } from "@/lib/data";
import { mediaUrl } from "@/lib/media";
import { themeToCssVars } from "@/lib/theme";
import "./globals.css";

const prompt = localFont({
  src: [
    { path: "../../font/prompt-300.ttf", weight: "300", style: "normal" },
    { path: "../../font/prompt-400.ttf", weight: "400", style: "normal" },
    { path: "../../font/prompt-500.ttf", weight: "500", style: "normal" },
    { path: "../../font/prompt-600.ttf", weight: "600", style: "normal" },
    { path: "../../font/prompt-700.ttf", weight: "700", style: "normal" },
  ],
  variable: "--font-prompt",
  display: "swap",
});
const notoJp = localFont({
  src: [
    { path: "../../font/noto-sans-jp-latin-300-normal.woff2", weight: "300", style: "normal" },
    { path: "../../font/noto-sans-jp-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../../font/noto-sans-jp-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../../font/noto-sans-jp-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "../../font/noto-sans-jp-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-noto-jp",
  display: "swap",
});
const cormorant = localFont({
  src: [
    { path: "../../font/cormorant-garamond-latin-wght-normal.woff2", weight: "400 600", style: "normal" },
    { path: "../../font/cormorant-garamond-latin-wght-italic.woff2", weight: "400 600", style: "italic" },
  ],
  variable: "--font-instrument",
  display: "swap",
});
const anuphan = localFont({
  src: [
    { path: "../../font/anuphan-thai-wght-normal.woff2", weight: "300 700", style: "normal" },
    { path: "../../font/anuphan-latin-wght-normal.woff2", weight: "300 700", style: "normal" },
  ],
  variable: "--font-anuphan",
  display: "swap",
});
const jetbrains = localFont({
  src: "../../font/jetbrains-mono-latin-wght-normal.woff2",
  weight: "100 800",
  variable: "--font-jetbrains",
  display: "swap",
});

// Content is edited live from the admin panel — always render at request time.
export const dynamic = "force-dynamic";

async function safeSettings() {
  await connection();
  try {
    return await getSettings();
  } catch (err) {
    console.error("Failed to load settings", err);
    return EMPTY_SETTINGS;
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const s = await safeSettings();
  let siteUrl = process.env.SITE_URL || "";
  if (!siteUrl || siteUrl.includes("localhost")) {
    try {
      const h = await headers();
      const host = h.get("x-forwarded-host") || h.get("host");
      if (host) {
        const proto = h.get("x-forwarded-proto") || (host.includes("localhost") ? "http" : "https");
        siteUrl = `${proto}://${host}`;
      }
    } catch {
      // headers() might not be available in some build contexts
    }
  }
  if (!siteUrl || siteUrl.includes("localhost")) {
    siteUrl = "https://makiyano.wo-nad.workers.dev";
  }

  const description = s.seoDescription || s.tagline || s.heroSubtitle || undefined;

  // รูปตอนแปะลิงก์: ให้ใช้รูปโปรไฟล์ร้าน (logoKey) เป็นหลัก ถ้าไม่มีให้ใช้รูปแบนเนอร์ (heroBannerKey)
  const previewKey = s.logoKey || s.heroBannerKey;
  const previewPath = mediaUrl(previewKey);
  const fullImageUrl = previewPath
    ? (previewPath.startsWith("http") ? previewPath : `${siteUrl.replace(/\/+$/, "")}${previewPath}`)
    : undefined;

  const logo = mediaUrl(s.logoKey);
  const logoFullUrl = logo
    ? (logo.startsWith("http") ? logo : `${siteUrl.replace(/\/+$/, "")}${logo}`)
    : undefined;

  return {
    metadataBase: new URL(siteUrl),
    alternates: {
      canonical: siteUrl,
    },
    title: { default: s.siteName, template: `%s — ${s.siteName}` },
    description,
    applicationName: s.siteName,
    icons: logoFullUrl ? { icon: logoFullUrl, apple: logoFullUrl } : undefined,
    openGraph: {
      type: "website",
      url: siteUrl,
      siteName: s.siteName,
      title: s.siteName,
      description,
      locale: "th_TH",
      images: fullImageUrl
        ? [
            {
              url: fullImageUrl,
              secureUrl: fullImageUrl,
              width: 1200,
              height: 1200,
              type: fullImageUrl.endsWith(".png") ? "image/png" : "image/jpeg",
              alt: s.siteName,
            },
          ]
        : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: s.siteName,
      description,
      images: fullImageUrl ? [fullImageUrl] : undefined,
    },
  };
}

export async function generateViewport(): Promise<Viewport> {
  const s = await safeSettings();
  return { themeColor: s.theme.background, width: "device-width", initialScale: 1 };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const s = await safeSettings();
  const style = themeToCssVars(s.theme) as CSSProperties;
  const previewKey = s.logoKey || s.heroBannerKey;
  const previewPath = mediaUrl(previewKey);
  const siteUrl = "https://makiyano.wo-nad.workers.dev";
  const fullImageUrl = previewPath
    ? (previewPath.startsWith("http") ? previewPath : `${siteUrl}${previewPath}`)
    : undefined;

  return (
    <html
      lang="th"
      data-scroll-behavior="smooth"
      style={style}
      className={`${prompt.variable} ${notoJp.variable} ${cormorant.variable} ${anuphan.variable} ${jetbrains.variable}`}
    >
      <head>
        {fullImageUrl ? <link rel="image_src" href={fullImageUrl} /> : null}
      </head>
      <body>{children}</body>
    </html>
  );
}
