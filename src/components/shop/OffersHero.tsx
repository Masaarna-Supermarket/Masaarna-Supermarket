"use client";
/* eslint-disable @next/next/no-img-element */
import type { offersOf } from "@/lib/catalog-model";
/** the top of the On sale page (also used by the shop) */
export function OffersHero({ o, lang, count }: { o: ReturnType<typeof offersOf>; lang: "en" | "ar"; count?: string }) {
  return (<div className="relative overflow-hidden rounded-2xl p-5 text-white shadow-card sm:p-7" style={{ background: o.color }} data-testid="offers-hero">
    {o.image && <img src={o.image} alt="" className="absolute inset-0 size-full object-cover opacity-35" />}
    <div className="relative flex items-center gap-4"><span className="text-5xl drop-shadow sm:text-6xl" aria-hidden>{o.emoji}</span>
      <div><h1 className="text-2xl font-extrabold sm:text-3xl">{o.title[lang]}</h1>{o.text[lang] && <p className="mt-1 max-w-xl opacity-95">{o.text[lang]}</p>}{count && <small className="mt-1 block font-bold opacity-90">{count}</small>}</div></div>
  </div>);
}
