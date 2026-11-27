"use client";
// Applies the saved theme (or the admin's unsaved draft) to the whole site: CSS variables + html data attributes.
import { useEffect } from "react";
import { useShop } from "@/lib/store";
import { useStudio } from "@/lib/studio";
import { themeAttrs, themeCss, withTheme } from "@/lib/theme";

export function ThemeStyle() {
  const saved = useShop((s) => s.settings.theme), draft = useStudio((s) => s.draftTheme), ready = useShop((s) => s.ready);
  const t = withTheme(draft || saved);
  const css = themeCss(t), attrs = themeAttrs(t);
  const key = JSON.stringify(attrs);
  useEffect(() => {
    const el = document.documentElement; document.getElementById("theme-boot")?.remove();
    for (const [k, v] of Object.entries(JSON.parse(key) as Record<string, string>)) el.setAttribute(k, v);
    // cache the SAVED theme so the next page load paints with it before scripts run (see layout.tsx)
    if (ready && !draft) try { localStorage.setItem("ms_theme_boot", JSON.stringify({ css, attrs: JSON.parse(key) })); } catch {}
  }, [key, css, ready, draft]);
  // device preview frames get the admin's draft from the parent window
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.data?.type !== "ms-studio-draft") return;
      const d = e.data;
      useStudio.setState({ draftTheme: d.theme, draftLayout: d.layout, draftBanners: d.banners });
    };
    addEventListener("message", on);
    try { if (window.self !== window.top) window.parent.postMessage({ type: "ms-studio-ready" }, location.origin); } catch {}
    return () => removeEventListener("message", on);
  }, []);
  return <style data-testid="theme-css" dangerouslySetInnerHTML={{ __html: css }} />;
}

