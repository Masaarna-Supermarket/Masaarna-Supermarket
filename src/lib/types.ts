export type Lang = "ar" | "en";
export type Bi = { en: string; ar: string };

export type Variant = { id: string; label: Bi; price: number; uq?: number };
export type Product = {
  id: string; slug: string; code?: string; barcode?: string; phenixId?: string; // Phenix Material_id (set by phenix/sync)
  name: Bi; desc: Bi; cat: string; brand: string;
  price: number; oldPrice: number | null; demoPrice?: boolean;
  stock: number; emoji: string; color: string; image: string; images?: string[]; // images = more photos after the main one
  popular: number; sold: number; age18: boolean; active: boolean; featured: boolean;
  tags: string[]; createdAt: number; size: string; unit: Bi; uq: number; variants: Variant[];
  net?: { qty: number; unit: "g" | "ml" | "pc" }; // manual net content (else read from size/name) → price per kg / L / 100 g (D-52)
  feat?: Record<string, string | string[] | boolean>; // feature values by feature id (D-54)
  promos?: string[]; // promotion sections this product is placed in by hand (D-56)
  // running offer (D-56): ends by itself at `until` (ms) or when stock falls to `floor`; `restore` = prices to go back to
  offer?: { src?: "flyer"; until?: number; floor?: number; restore?: { price: number; oldPrice: number | null; variants: Product["variants"] } };
};
/** weekly flyer (D-60): shown on masaarnasupermarket.ae/offers until `until` */
export type FlyerItem = { id: string; name: Bi; unit: Bi; price: number; was?: number; product?: string; image?: string };
export type Flyer = { on: boolean; title: Bi; until: number; image: string; items: FlyerItem[] };
/** promotion section on the On sale page, like "1 AED deals" (D-56) */
export type Promo = { id: string; name: Bi; emoji: string; color: string; kind: "manual" | "price" | "pct" | "ends" | "cat" | "all"; value?: number; cat?: string; image?: string; hideEmpty?: boolean; active: boolean; home: boolean; sort: number };
/** ADMIN ONLY (table batches, staff read only): a batch of a product with its dates (D-56) */
export type Batch = { id: string; product: string; batch?: string; qty: number; made?: string; expires: string; offered?: boolean; done?: boolean; note?: string; at?: number };
/** ADMIN ONLY (table staff_config) */
export type StaffConfig = { id: string; warnDays?: number; steps?: { days: number; pct: number }[]; section?: string };
// Features & filters (D-54): defined once on the Features page, picked from dropdowns in the product form.
export type FeatureValue = { id: string; label: Bi; color?: string };
export type Feature = { id: string; name: Bi; kind: "select" | "multi" | "color" | "yesno" | "text"; values: FeatureValue[]; filter: boolean; onPage: boolean; cats: string[]; sort: number; active: boolean };
export type CatalogRules = {
  perRule?: "auto" | "big" | "small";   // price per kg/L, per 100 g/ml, or automatic by pack size
  weights?: number[];                   // weight choices for loose items, grams
  filters?: string[]; filtersOff?: string[]; // shop filter order / hidden ("f:<feature id>" for features)
  noPhoto?: { color: string; emojis: string }; // tile colour + extra emoji choices when there is no photo
  brands?: string[];                    // brand list (products may also add new ones)
};
export type Category = { id: string; name: Bi; emoji: string; image?: string; color: string; parent: string | null; sort: number };
export type BannerCta = { label: Bi; link: string; kind: "solid" | "outline" };
export type BannerStyle = {
  preset: "emoji" | "text" | "products" | "image" | "video";
  gradient?: string;            // CSS gradient, or "theme:N" (follows the colour scheme)
  align?: "start" | "center";
  textColor?: "light" | "dark";
  ctas?: BannerCta[];           // several buttons; falls back to cta/link
  products?: string[];          // "products" preset: up to 20 ids (first 3 shown)
  image?: string;               // "image" preset background (also the video poster)
  imageMobile?: string;         // optional phone-sized picture
  video?: string;               // "video" preset: MP4/WebM link, plays muted and looped
  overlay?: number;             // 0-80 % dark layer so text stays readable
  focus?: "start" | "center" | "end"; // which side of the picture to keep in view (fill mode)
  focusY?: "top" | "center" | "bottom";
  fit?: "contain" | "cover";    // contain = whole picture (default), cover = fill the banner (crops)
  textOn?: boolean;             // false = picture only (for flyers that already have text); default true
};
export type Banner = { id: string; title: Bi; text: Bi; cta: Bi; link: string; color: string; emoji: string; active: boolean; sort: number; style?: BannerStyle };

// Storefront design (UniTheme2-style "design right on the storefront", rebuilt natively, D-33)
export type DeviceCols = { desktop: number; tablet: number; phone: number };
export type Theme = {
  preset: string; primary: string; accent: string; bg: string;
  radius: number; button: "pill" | "rounded" | "square"; card: "shadow" | "border" | "flat";
  header: "compact" | "normal" | "tall"; headerScroll?: "smart" | "always" | "static"; glass: boolean; stickers: boolean; quickView: boolean; unitPrice: boolean;
  cols: DeviceCols;
};
export type HomeBlock = { id: string; hidden: boolean };
export type Zone = { id: string; name: Bi; fee: number; freeOver: number; minOrder: number; active: boolean };
export type Coupon = { code: string; type: "percent" | "fixed" | "freeDelivery"; value: number; minSubtotal: number; active: boolean; until?: number; hidden?: boolean; note?: Bi };

export type OrderStatus = "new" | "confirmed" | "preparing" | "out" | "ready" | "done" | "cancelled";
export type Slot = { key: string; label: string; start: number; end: number };
export type OrderLine = { id: string; variant: string | null; name: Bi; vlabel: Bi | null; qty: number; price: number; missing?: boolean };
export type HistoryItem = { status: OrderStatus; at: number; note?: string };
/** building = the whole address in one line (always filled); the parts are filled by the website since 1 Jan 2027 */
export type OrderAddress = { zone: string; zoneName: Bi; building: string; notes: string; lat?: number; lng?: number; km?: number; kind?: "villa" | "flat"; street?: string; house?: string; bldg?: string; floor?: string; flat?: string; landmark?: string };
export type Order = {
  id: string; number: string; createdAt: number; status: OrderStatus; history: HistoryItem[];
  customer: { name: string; phone: string; country: string; email: string; phone2?: string }; // phone2 = UAE number for the driver when phone is from abroad
  method: "delivery" | "pickup";
  address: OrderAddress | null;
  slot: Slot; payment: string; lines: OrderLine[];
  subtotal: number; discount: number; delivery: number; total: number; vat: number; coupon: string | null; lang: Lang;
  staffNote?: string;
  idem?: string;        // one-time key: a double click can't create two orders (D-43)
  inPhenix?: boolean;   // staff entered it in Phenix: its quantities stop counting as reserved (D-42)
  phenixInvoice?: string; // Phenix invoice number → status Preparing automatically (D-49)
  paid?: { at: number; by: "cash" | "card" | "ziina" | "network" | "receipt"; ref?: string; amount?: number };
  pickedAt?: number; deliveredAt?: number; // driver link taps (D-49)
  driverToken?: string; // secret for the driver link (staff only; never shown to customers)
  check?: "location" | "far"; // no map location, or outside the delivery circle: staff confirm with the customer (D-60)
  payRef?: string;      // online payment id (Ziina / Network)
};
export type LogItem = { at: number; action: string; detail: string; who: string };

// Staff abilities: ticked one by one per person (Saad's decision, Sept 2026), not fixed roles.
export const PERMS = ["orders.view", "orders.status", "products.edit", "products.bulk", "categories.edit", "customers.view", "delivery.edit",
  "marketing.edit", "payments.edit", "content.edit", "settings.edit", "staff.manage", "log.view"] as const;
export type Perm = (typeof PERMS)[number];
export type Staff = { id: string; name: string; pin: string; perms: Perm[]; active: boolean };

// Home page of masaarnasupermarket.ae (D-58)
export type SiteSlide = { id: string; on: boolean; tint: string; arr?: string; pic?: string; image?: string; full?: boolean; imgs?: (string | string[])[]; v?: number; link: string; title: Bi; text: Bi; btn: Bi; ghost: Bi };
export type SiteTable = { id: string; on: boolean; style: string; tab: Bi; ghost: Bi; title: Bi; pics?: string[]; plates: string[][]; more: string[]; ask?: { on: boolean; label: Bi; msg: Bi } };
/** home page blocks (D-63): order = order on the page. Fields depend on the type, see home-blocks.tsx and masaarna-website/src/render.js */
export type SiteItem = { id: string; on?: boolean; auto?: string; icon?: string; title?: Bi; text?: Bi; btn?: Bi; link?: string; image?: string; pic?: string; pics?: string[]; tint?: string };
export type SiteShelfTab = { id: string; on?: boolean; name: Bi; cat?: string; ids: string[] };
export type SiteBlock = { id: string; type: "hero" | "facts" | "flyer" | "offers" | "cats" | "shelf" | "fresh" | "bento" | "tables" | "how" | "tips" | "insta" | "join" | "products" | "picture"; on?: boolean; title?: Bi; ghost?: Bi; text?: Bi; btn?: Bi; btnOn?: boolean; link?: string; count?: number; ids?: string[]; cat?: string; cats?: string[]; hide?: string[]; tabs?: SiteShelfTab[]; items?: SiteItem[]; layout?: "fit" | "classic"; tint?: string; image?: string; full?: boolean };
export type SiteMenuCard = { id: string; on: boolean; top?: boolean; color: string; title: Bi; text: Bi; link?: string; image?: string };
export type SiteFoot = { text: Bi; join: { on?: boolean; label: Bi } };
export type SiteHome = { slides: SiteSlide[]; tables: SiteTable[]; blocks?: SiteBlock[]; menu?: SiteMenuCard[]; foot?: SiteFoot; theme?: SiteTheme; base?: number };
/** colours of the website; an empty value keeps the original look */
export type SiteTheme = { main?: string; dark?: string; accent?: string; light?: string; bg?: string; round?: "soft" | "less" | "none" };
export type Settings = {
  home?: SiteHome;
  storeName: Bi; address: Bi; hours: Bi; phone: string; whatsapp: string; email: string;
  mapUrl: string; talabatUrl: string; instagram: string; tiktok: string; whatsappCommunity: string; googleReview: string;
  vatRate: number; trn?: string; currency: string; storeOpen: boolean; pickup: boolean;
  slotStart: number; slotEnd: number; slotHours: number; slotCapacity: number; sameDayCutoffMins: number;
  payments: { cod: boolean; ziina: boolean; network?: boolean; tabby: boolean; tamara: boolean };
  lowStock: number; adminPin: string; defaultLang: Lang; phoneCountry: string;
  autoStatus: boolean; autoConfirmMins: number; prepLeadMins: number; completeAfterMins: number; pickupCompleteMins: number;
  pages: Partial<Record<"about" | "terms" | "privacy" | "returns", Bi>>;
  staff?: Staff[];
  theme?: Theme; homeLayout?: HomeBlock[];
  stockBuffer?: number; // units kept back from the website per item (Phenix sync, D-43)
  collections?: Partial<Record<"popular" | "best" | "new", { mode?: "mix" | "manual" | "auto"; pins?: string[] }>>; // D-52
  autoMode?: "both" | "events"; // events = statuses only move on real events (Phenix invoice, driver, payment); both = timers as backup
  driverPhone?: string;          // WhatsApp number the driver link is sent to
  catalog?: CatalogRules; // D-54
  offers?: { title?: Bi; text?: Bi; emoji?: string; color?: string; image?: string; promos?: Promo[]; flyer?: Flyer; flyerDraft?: Flyer }; // On sale page look (D-55) + sections (D-56)
  shopLat?: number; shopLng?: number; deliveryRadiusKm?: number; // delivery only inside this circle (0 = no limit), D-47
};
