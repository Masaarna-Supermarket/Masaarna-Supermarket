"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUp, Banknote, Leaf, MapPin, Phone, Truck, Clock } from "lucide-react";
import { useT } from "../Providers";
import { useShop } from "@/lib/store";
import { asset } from "@/lib/util";
import { Logo, socials, WaIcon, type Social } from "./bits";
import { LangSwitch } from "./Header";

export function QrCard({ x }: { x: Social }) {
  const { t } = useT();
  return (<a href={x.url} target="_blank" rel="noopener" className="grid justify-items-center gap-2 rounded-2xl bg-white p-3 shadow-card transition hover:-translate-y-1 hover:shadow-lift" data-testid="qr">
    <img src={asset(x.qr)} alt={`QR ${t(x.key)}`} loading="lazy" width={150} height={150} className="aspect-square w-full max-w-40 rounded-lg bg-white object-contain" />
    <span className="flex items-center gap-1.5 font-extrabold" style={{ color: x.color }}><x.Icon className="size-[18px]" />{t(x.key)}</span></a>);
}
export function QrRow({ className = "" }: { className?: string }) {
  const s = useShop((x) => x.settings);
  return <div className={`grid grid-cols-[repeat(auto-fit,minmax(128px,1fr))] gap-3.5 max-md:hidden ${className}`}>{socials(s).map((x) => <QrCard key={x.key} x={x} />)}</div>;
}
export function SocialButtons() {
  const { t } = useT(); const s = useShop((x) => x.settings);
  return <div className="flex flex-wrap gap-2 md:hidden" data-testid="soc-buttons">{socials(s).map((x) => (
    <a key={x.key} href={x.url} target="_blank" rel="noopener" className="flex min-h-11 flex-[1_1_45%] items-center justify-center gap-2 rounded-full font-bold text-white" style={{ background: x.color }}><x.Icon className="size-5" />{t(x.key)}</a>))}</div>;
}

export function Footer() {
  const { lang, t, L } = useT();
  const s = useShop((x) => x.settings), cats = useShop((x) => x.categories);
  const [top, setTop] = useState(false);
  useEffect(() => { const f = () => setTop(scrollY > 600); addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f); }, []);
  const feats = [[Truck, "f1"], [Leaf, "f2"], [Banknote, "f3"], [WaIcon, "f4"]] as const;
  return (<>
    <section className="mt-12 border-t border-line bg-white">
      <div className="mx-auto grid max-w-[1280px] grid-cols-2 gap-4 px-4 py-5 md:grid-cols-4">
        {feats.map(([I, k]) => (<div key={k} className="flex items-center gap-3"><I className="size-8 shrink-0 text-brand-600" />
          <div><b className="block">{t(k)}</b><small className="text-muted">{t(`${k}s` as "f1s")}</small></div></div>))}
      </div>
    </section>
    <section className="border-t border-line bg-sand" data-testid="connect">
      <div className="mx-auto max-w-[1280px] px-4 py-7">
        <div className="mb-4 flex items-center gap-4">
          <img src={asset("img/logo-240.webp")} alt="" width={88} height={88} loading="lazy" className="size-16 rounded-full shadow-card md:size-22" />
          <div><h2 className="text-2xl font-extrabold text-brand-700">{t("scanConnect")}</h2><p className="text-muted max-md:hidden">{t("scanHint")}</p></div>
        </div>
        <QrRow /><SocialButtons />
      </div>
    </section>
    <footer className="bg-brand-700 text-brand-100">
      <div className="mx-auto grid max-w-[1280px] gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1.2fr_1fr]">
        <div className="grid content-start gap-3"><Logo light /><p>{t("footerAbout")}</p>
          <a className="w-fit rounded-full bg-accent px-5 py-2.5 font-bold text-white" href={s.talabatUrl} target="_blank" rel="noopener">{t("orderTalabat")}</a></div>
        <div className="grid content-start gap-1.5"><h4 className="mb-1 font-bold text-white">{t("categories")}</h4>
          {cats.filter((c) => !c.parent).sort((a, b) => a.sort - b.sort).map((c) => <Link key={c.id} href={`/${lang}/c/${c.id}/`} className="hover:text-white">{L(c.name)}</Link>)}</div>
        <div className="grid content-start gap-2"><h4 className="mb-1 font-bold text-white">{t("visit")}</h4>
          <p className="flex gap-2"><MapPin className="size-5 shrink-0" />{L(s.address)}</p>
          <p className="flex gap-2"><Phone className="size-5 shrink-0" /><bdi>{s.phone}</bdi></p>
          <p className="flex gap-2"><Clock className="size-5 shrink-0" />{L(s.hours)}</p>
          <a href={s.mapUrl} target="_blank" rel="noopener" className="font-bold hover:text-white">{t("directions")} ↗</a>
          <h4 className="mt-3 font-bold text-white">{t("follow")}</h4>
          <div className="flex gap-2">{socials(s).map((x) => (<a key={x.key} href={x.url} target="_blank" rel="noopener" aria-label={t(x.key)} title={t(x.key)}
            className="grid size-10 place-items-center rounded-full bg-white/12 hover:bg-white hover:text-brand-700"><x.Icon className="size-5" /></a>))}</div></div>
        <div className="grid content-start gap-1.5"><h4 className="mb-1 font-bold text-white">{t("about")}</h4>
          {(["about", "terms", "privacy", "returns"] as const).map((k) => <Link key={k} href={`/${lang}/page/${k}/`} className="hover:text-white">{t(k === "terms" ? "termsP" : k)}</Link>)}
          <Link href={`/${lang}/track/`} className="hover:text-white">{t("track")}</Link>
          <LangSwitch className="mt-2 w-fit border-white/35 text-white" /></div>
      </div>
      <div className="border-t border-white/15"><div className="mx-auto max-w-[1280px] px-4 py-4 text-sm">© {new Date().getFullYear()} {L(s.storeName)}</div></div>
    </footer>
    {top && <button onClick={() => scrollTo({ top: 0, behavior: "smooth" })} aria-label={t("backTop")} className="fixed bottom-20 end-4 z-30 grid size-12 place-items-center rounded-full bg-brand-600 text-white shadow-lift md:bottom-6"><ArrowUp /></button>}
  </>);
}
