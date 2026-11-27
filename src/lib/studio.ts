// Storefront design studio state. Drafts live only in the admin's browser until Save (draft mode).
import { create } from "zustand";
import type { Banner, HomeBlock, Perm, Theme } from "./types";

export type Tool = "theme" | "layout" | "banners" | "preview" | null;
type UIPrefs = { side: "start" | "end"; compact: boolean; dark: boolean };
type S = {
  tool: Tool; draftTheme: Theme | null; draftLayout: HomeBlock[] | null; draftBanners: Banner[] | null; bannerSel: string | null;
  device: "tablet" | "phone"; prefs: UIPrefs;
  set: (p: Partial<S>) => void; dirty: () => boolean; discard: () => void; setPrefs: (p: Partial<UIPrefs>) => void;
};
const loadPrefs = (): UIPrefs => { try { return { side: "end", compact: false, dark: false, ...JSON.parse(localStorage.getItem("ms_studio_ui") || "{}") }; } catch { return { side: "end", compact: false, dark: false }; } };
export const useStudio = create<S>((set, get) => ({
  tool: null, draftTheme: null, draftLayout: null, draftBanners: null, bannerSel: null, device: "phone",
  prefs: { side: "end", compact: false, dark: false },
  set: (p) => set(p),
  dirty: () => { const s = get(); return !!(s.draftTheme || s.draftLayout || s.draftBanners); },
  discard: () => set({ draftTheme: null, draftLayout: null, draftBanners: null }),
  setPrefs: (p) => { const prefs = { ...get().prefs, ...p }; set({ prefs }); try { localStorage.setItem("ms_studio_ui", JSON.stringify(prefs)); } catch {} },
}));
export const initPrefs = () => useStudio.setState({ prefs: loadPrefs() });

// Admin session (browser-only in the test version, K-24). sessionStorage for the admin tab, localStorage copy (12 h) for new tabs.
export type StudioSession = { name: string; perms: Perm[] };
export function readAdminSession(): StudioSession | null {
  try {
    const s = sessionStorage.getItem("ms_admin_sess"); if (s) return JSON.parse(s);
    const l = JSON.parse(localStorage.getItem("ms_admin_studio") || "null");
    if (l && l.exp > Date.now()) return { name: l.name, perms: l.perms };
  } catch {}
  return null;
}
export const inFrame = () => { try { return window.self !== window.top; } catch { return true; } };
