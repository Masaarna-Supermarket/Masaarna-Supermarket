import { Header } from "@/components/shop/Header";
import { Footer } from "@/components/shop/Footer";
import { Overlays, BottomNav } from "@/components/shop/Overlays";
import { Studio } from "@/components/studio/Studio";

export default async function ShopLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  return (<>
    <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-2 focus:top-2 focus:z-[100] focus:rounded-lg focus:bg-white focus:p-2">{lang === "ar" ? "تخطَّ إلى المحتوى" : "Skip to content"}</a>
    <Header />
    <main id="main" className="pb-20 md:pb-0">{children}</main>
    <Footer />
    <BottomNav />
    <Overlays />
    <Studio />
  </>);
}
