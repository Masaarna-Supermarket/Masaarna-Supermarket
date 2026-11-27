"use client";
// Small UI state shared across the page (cart drawer, mobile menu, quick view).
import { create } from "zustand";
type UI = {
  cartOpen: boolean; menuOpen: boolean; quickId: string | null; ageFor: { id: string; variant: string | null } | null;
  set: (p: Partial<Omit<UI, "set">>) => void;
};
export const useUI = create<UI>((set) => ({ cartOpen: false, menuOpen: false, quickId: null, ageFor: null, set: (p) => set(p) }));
