"use client";
import { useT } from "../Providers";
import { useShop } from "@/lib/store";
export function InfoPage({ slug }: { slug: "about" | "terms" | "privacy" | "returns" }) {
  const { lang, t, L } = useT(); const pages = useShop((s) => s.settings.pages || {});
  const title = t(slug === "terms" ? "termsP" : slug);
  const body = L(pages[slug]) || (lang === "ar" ? "سيتم إضافة هذا المحتوى من لوحة التحكم." : "This page will be filled in from the admin panel.");
  return <div className="mx-auto max-w-3xl px-4"><h1 className="my-5 text-3xl font-extrabold">{title}</h1><div className="whitespace-pre-line rounded-2xl bg-white p-6 leading-relaxed shadow-card">{body}</div></div>;
}
