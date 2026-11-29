"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { Toaster } from "sonner";
import type { Lang } from "@/lib/types";
import { translate, pick, type Key } from "@/lib/i18n";
import { useShop } from "@/lib/store";
import { ThemeStyle } from "./studio/ThemeStyle";
import { Ripples } from "./ui/moments";
import { setPriceRule } from "@/lib/catalog-helpers";
import { MotionConfig } from "motion/react";

const LangCtx = createContext<Lang>("ar");
export const useLang = () => useContext(LangCtx);
export function useT() {
  const lang = useLang();
  return { lang, t: (k: Key, v?: Record<string, string | number>) => translate(lang, k, v), L: (o?: { en: string; ar: string } | null) => pick(lang, o) };
}

export function Providers({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  const init = useShop((s) => s.init), run = useShop((s) => s.runAutomation), perRule = useShop((s) => s.settings.catalog?.perRule);
  setPriceRule(perRule); // price per kg / per 100 g rule (D-54), before children render
  useEffect(() => {
    try { localStorage.setItem("ms_lang", lang); } catch {}
    init().then(() => run());
    const id = setInterval(() => run(), 30000); // statuses move on their own (D-18)
    return () => clearInterval(id);
  }, [lang, init, run]);
  // Phones: messages at the top so they never cover the cart / checkout buttons at the bottom.
  const [narrow, setNarrow] = useState(false);
  useEffect(() => { const q = matchMedia("(max-width: 767px)"); const f = () => setNarrow(q.matches); f(); q.addEventListener("change", f); return () => q.removeEventListener("change", f); }, []);
  return (
    <LangCtx.Provider value={lang}>
      <ThemeStyle />
      <Ripples />
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
      {/* problems stay 6 seconds, confirmations 2.5 seconds (D-20) */}
      <Toaster position={narrow ? "top-center" : "bottom-center"} dir={lang === "ar" ? "rtl" : "ltr"} richColors closeButton
        toastOptions={{ duration: 2500, className: "font-sans", style: { fontFamily: "var(--font-tajawal)" } }} offset={{ bottom: 84 }} mobileOffset={{ top: 12 }} />
    </LangCtx.Provider>
  );
}
