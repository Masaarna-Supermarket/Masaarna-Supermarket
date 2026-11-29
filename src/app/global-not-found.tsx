// Page for any address that does not exist (D-54 recheck): bilingual, with the way back.
import type { Metadata } from "next";
export const metadata: Metadata = { title: "404 · Masaarna مسارنا", robots: { index: false } };
const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
export default function GlobalNotFound() {
  const a = { display: "inline-block", margin: 6, padding: "12px 22px", borderRadius: 999, background: "#2b8a3e", color: "#fff", fontWeight: 800, textDecoration: "none" } as const;
  return (
    <html lang="ar" dir="rtl">
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeItems: "center", background: "#faf7f0", fontFamily: "system-ui, Tahoma, sans-serif", color: "#1d1d1b", textAlign: "center", padding: 24 }}>
        <main>
          <div style={{ fontSize: 64 }} aria-hidden>🧺</div>
          <h1 style={{ margin: "8px 0" }}>الصفحة غير موجودة</h1>
          <p style={{ margin: "0 0 18px", color: "#6b6b6b" }} dir="ltr">This page could not be found.</p>
          <a href={`${BASE}/ar/`} style={a}>الرئيسية</a><a href={`${BASE}/en/`} style={{ ...a, background: "#fff", color: "#2b8a3e", border: "2px solid #2b8a3e" }}>Home</a>
        </main>
      </body>
    </html>
  );
}
