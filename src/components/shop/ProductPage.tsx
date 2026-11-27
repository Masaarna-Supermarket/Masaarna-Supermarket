"use client";
import { Arr } from "@/components/ui/Arr";
import { useMemo } from "react";
import { useT } from "../Providers";
import { useShop } from "@/lib/store";
import { Crumbs } from "./Listing";
import { ProductDetail } from "./ProductDetail";
import { ProductRail, Empty } from "./ProductCard";
import Link from "next/link";

export function ProductPage({ id }: { id: string }) {
  const { lang, t, L } = useT();
  const products = useShop((s) => s.products), ready = useShop((s) => s.ready);
  const p = products.find((x) => x.id === id);
  const cat = useShop((s) => s.categories.find((c) => c.id === p?.cat));
  const related = useMemo(() => p ? products.filter((x) => x.active && x.cat === p.cat && x.id !== p.id).sort((a, b) => b.popular - a.popular).slice(0, 14) : [], [products, p]);
  if (!p || (!p.active && ready)) return <Empty emoji="🧺" title={t("notFoundTitle")}><Link href={`/${lang}/`} className="rounded-full bg-brand-600 px-6 py-2.5 font-bold text-white">{t("backHome")}</Link></Empty>;
  return (
    <div className="mx-auto max-w-[1280px] px-4">
      <Crumbs items={[[t("home"), `/${lang}/`], [L(cat?.name), `/${lang}/c/${p.cat}/`], [L(p.name)]]} />
      <div className="my-3"><ProductDetail p={p} full /></div>
      {related.length > 0 && (<section className="my-8"><div className="mb-3 flex justify-between"><h2 className="text-xl font-extrabold">{t("related")}</h2>
        <Link href={`/${lang}/c/${p.cat}/`} className="font-bold text-accent">{t("seeAll")} <Arr /></Link></div><ProductRail list={related} /></section>)}
    </div>
  );
}
