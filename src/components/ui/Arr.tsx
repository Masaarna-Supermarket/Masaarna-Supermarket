"use client";
import { useLang } from "../Providers";
// "Go on" arrow that points the reading direction (← in Arabic, → in English).
export function Arr() { return <span aria-hidden>{useLang() === "ar" ? "←" : "→"}</span>; }
