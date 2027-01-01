import { Header } from "@/components/shop/Header";
import { Footer } from "@/components/shop/Footer";
import { Overlays, BottomNav } from "@/components/shop/Overlays";
import { Studio } from "@/components/studio/Studio";

export default async function ShopLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  // The old test shop is closed: its pages lead to masaarnasupermarket.ae. Only the driver link and old order links stay here.
  const go = `(function(){if(!/github\\.io$/.test(location.hostname))return;var p=location.pathname;if(/\\/(driver|track|order)\\//.test(p))return;var c=p.match(/\\/c\\/([a-z0-9-]+)/);location.replace("https://masaarnasupermarket.ae/${lang === "en" ? "en/" : ""}"+(c?"shop?c="+c[1]:/\\/(sale|offers)\\//.test(p)?"offers":/\\/(search|list)\\//.test(p)?"shop":""))})()`;
  return (<>
    <script dangerouslySetInnerHTML={{ __html: go }} />
    <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-2 focus:top-2 focus:z-[100] focus:rounded-lg focus:bg-white focus:p-2">{lang === "ar" ? "تخطَّ إلى المحتوى" : "Skip to content"}</a>
    <Header />
    <main id="main" className="pb-20 md:pb-0">{children}</main>
    <Footer />
    <BottomNav />
    <Overlays />
    <Studio />
  </>);
}
