"use client";
import { createContext, useContext, useEffect } from "react";
import { Toaster } from "sonner";
import type { Lang } from "@/lib/types";
import { translate, pick, type Key } from "@/lib/i18n";
import { useShop } from "@/lib/store";
import { ThemeStyle } from "./studio/ThemeStyle";

const LangCtx = createContext<Lang>("ar");
export const useLang = () => useContext(LangCtx);
export function useT() {
  const lang = useLang();
  return { lang, t: (k: Key, v?: Record<string, string | number>) => translate(lang, k, v), L: (o?: { en: string; ar: string } | null) => pick(lang, o) };
}

export function Providers({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  const init = useShop((s) => s.init), run = useShop((s) => s.runAutomation);
  useEffect(() => {
    try { localStorage.setItem("ms_lang", lang); } catch {}
    init().then(() => run());
    const id = setInterval(() => run(), 30000); // statuses move on their own (D-18)
    return () => clearInterval(id);
  }, [lang, init, run]);
  return (
    <LangCtx.Provider value={lang}>
      <ThemeStyle />
      {children}
      {/* problems stay 6 seconds, confirmations 2.5 seconds (D-20) */}
      <Toaster position="bottom-center" dir={lang === "ar" ? "rtl" : "ltr"} richColors closeButton
        toastOptions={{ duration: 2500, className: "font-sans", style: { fontFamily: "var(--font-tajawal)" } }} offset={{ bottom: 84 }} mobileOffset={{ bottom: 84 }} />
    </LangCtx.Provider>
  );
}
