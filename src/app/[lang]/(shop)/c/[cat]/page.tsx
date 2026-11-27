import type { Metadata } from "next";
import { Listing } from "@/components/shop/Listing";
import { demoCategories } from "@/lib/demo";
import { LANGS, pick } from "@/lib/i18n";
import type { Lang } from "@/lib/types";

export const dynamicParams = false;
export function generateStaticParams() { return LANGS.flatMap((lang) => demoCategories.map((c) => ({ lang, cat: c.id }))); }
export async function generateMetadata({ params }: PageProps<"/[lang]/c/[cat]">): Promise<Metadata> {
  const { lang, cat } = await params; const c = demoCategories.find((x) => x.id === cat);
  return { title: pick(lang as Lang, c?.name), alternates: { languages: { ar: `/ar/c/${cat}/`, en: `/en/c/${cat}/` } } };
}
export default async function Page({ params }: PageProps<"/[lang]/c/[cat]">) { const { cat } = await params; return <Listing kind="cat" catId={cat} />; }
