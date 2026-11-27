import { THEME_BOOT } from "@/lib/theme";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { notFound } from "next/navigation";
import "../globals.css";
import { LANGS } from "@/lib/i18n";
import type { Lang } from "@/lib/types";
import { Providers } from "@/components/Providers";

// Tajawal (Arabic + Latin) shipped with the site: no Google request, works offline, faster first paint.
const tajawal = localFont({
  src: [
    { path: "../../fonts/tajawal-arabic-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../../fonts/tajawal-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../../fonts/tajawal-arabic-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../../fonts/tajawal-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../../fonts/tajawal-arabic-700-normal.woff2", weight: "700", style: "normal" },
    { path: "../../fonts/tajawal-latin-700-normal.woff2", weight: "700", style: "normal" },
    { path: "../../fonts/tajawal-arabic-800-normal.woff2", weight: "800", style: "normal" },
    { path: "../../fonts/tajawal-latin-800-normal.woff2", weight: "800", style: "normal" },
  ],
  variable: "--font-tajawal", display: "swap",
});

export const dynamicParams = false;
export function generateStaticParams() { return LANGS.map((lang) => ({ lang })); }

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  const ar = lang === "ar";
  return {
    title: { default: ar ? "مسارنا سوبرماركت | بقالة طازجة في الشارقة" : "Masaarna Supermarket | Fresh groceries in Sharjah", template: ar ? "%s | مسارنا" : "%s | Masaarna" },
    description: ar ? "بقالة طازجة تصل إلى باب منزلك في مدينة تلال والسيوح، الشارقة." : "Fresh groceries delivered to your door in Tilal City and Siyouh, Sharjah.",
    icons: { icon: `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/favicon.png`, apple: `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/img/logo-192.png` },
    manifest: `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/manifest.webmanifest`,
    alternates: { languages: { ar: "/ar/", en: "/en/" } },
    openGraph: { siteName: "Masaarna Supermarket", images: [`${process.env.NEXT_PUBLIC_BASE_PATH || ""}/img/logo-512.png`], locale: ar ? "ar_AE" : "en_AE", type: "website" },
  };
}
export const viewport: Viewport = { themeColor: "#3c4a2f", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!LANGS.includes(lang as Lang)) notFound();
  return (
    <html lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} className={tajawal.variable} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} /></head>
      <body className="min-h-dvh font-sans antialiased">
        <Providers lang={lang as Lang}>{children}</Providers>
      </body>
    </html>
  );
}
