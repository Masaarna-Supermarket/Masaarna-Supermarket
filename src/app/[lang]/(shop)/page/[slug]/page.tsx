import { InfoPage } from "@/components/shop/InfoPage";
import { LANGS } from "@/lib/i18n";
const SLUGS = ["about", "terms", "privacy", "returns"] as const;
export const dynamicParams = false;
export function generateStaticParams() { return LANGS.flatMap((lang) => SLUGS.map((slug) => ({ lang, slug }))); }
export default async function Page({ params }: PageProps<"/[lang]/page/[slug]">) { const { slug } = await params; return <InfoPage slug={slug as (typeof SLUGS)[number]} />; }
