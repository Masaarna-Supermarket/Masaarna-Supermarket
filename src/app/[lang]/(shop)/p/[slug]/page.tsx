import type { Metadata } from "next";
import { ProductPage } from "@/components/shop/ProductPage";
import { demoProducts } from "@/lib/demo";
import { LANGS, pick } from "@/lib/i18n";
import type { Lang } from "@/lib/types";

// One real page per product (better for Google than the old #/p/ links).
export const dynamicParams = false;
export function generateStaticParams() { return LANGS.flatMap((lang) => demoProducts.filter((p) => p.active).map((p) => ({ lang, slug: p.slug }))); }
export async function generateMetadata({ params }: PageProps<"/[lang]/p/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params; const p = demoProducts.find((x) => x.slug === slug);
  if (!p) return {};
  const l = lang as Lang;
  return { title: pick(l, p.name), description: pick(l, p.desc).slice(0, 160),
    alternates: { languages: { ar: `/ar/p/${slug}/`, en: `/en/p/${slug}/` } },
    openGraph: { title: pick(l, p.name), description: pick(l, p.desc).slice(0, 160), images: p.image ? [p.image] : undefined } };
}
export default async function Page({ params }: PageProps<"/[lang]/p/[slug]">) {
  const { lang, slug } = await params; const p = demoProducts.find((x) => x.slug === slug)!;
  const l = lang as Lang;
  const ld = { "@context": "https://schema.org", "@type": "Product", name: pick(l, p.name), sku: p.code || p.id, gtin: p.barcode || undefined, image: p.image || undefined,
    description: pick(l, p.desc), offers: { "@type": "Offer", priceCurrency: "AED", price: p.price, availability: p.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" } };
  return (<>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
    <ProductPage id={p.id} />
  </>);
}
