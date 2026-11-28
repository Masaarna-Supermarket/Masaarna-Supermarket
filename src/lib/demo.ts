// Demo store setup (banners, delivery zones, coupons, settings). Catalogue comes from data/catalog.json.
import type { Banner, Zone, Coupon, Settings, Product, Category } from "./types";
import catalog from "@/data/catalog.json";

export const DEMO_VERSION = 10; // 10 = brands detected from names (D-52); 9 = delivery circle 2.5 km; 8 = Arabic draft names for 221 products (28 Nov 2026); 7 = real prices merged
export const demoProducts = catalog.products as unknown as Product[];
export const demoCategories = catalog.categories as unknown as Category[];
export const demoBanners: Banner[] = [
 {
  "id": "b1",
  "title": {
   "en": "Fresh every morning",
   "ar": "طازج كل صباح"
  },
  "text": {
   "en": "Fruits & vegetables delivered in Tilal City & Siyouh",
   "ar": "فواكه وخضروات توصل إلى مدينة تلال والسيوح"
  },
  "cta": {
   "en": "Shop fresh",
   "ar": "تسوق الطازج"
  },
  "link": "c/fruits",
  "color": "#2f4a2c",
  "emoji": "🥬",
  "active": true,
  "sort": 1
 },
 {
  "id": "b2",
  "title": {
   "en": "Weekly offers",
   "ar": "عروض الأسبوع"
  },
  "text": {
   "en": "Save on pantry essentials",
   "ar": "وفّر على أساسيات المطبخ"
  },
  "cta": {
   "en": "See offers",
   "ar": "شاهد العروض"
  },
  "link": "sale",
  "color": "#c4461c",
  "emoji": "🏷️",
  "active": true,
  "sort": 2
 },
 {
  "id": "b3",
  "title": {
   "en": "Free delivery over AED 50",
   "ar": "توصيل مجاني فوق 50 درهم"
  },
  "text": {
   "en": "In Tilal City",
   "ar": "داخل مدينة تلال"
  },
  "cta": {
   "en": "Start shopping",
   "ar": "ابدأ التسوق"
  },
  "link": "c/mezze",
  "color": "#6b7b3a",
  "emoji": "🚚",
  "active": true,
  "sort": 3
 }
];
export const demoZones: Zone[] = [
 {
  "id": "z1",
  "name": {
   "en": "Tilal City",
   "ar": "مدينة تلال"
  },
  "fee": 5,
  "freeOver": 50,
  "minOrder": 25,
  "active": true
 },
 {
  "id": "z2",
  "name": {
   "en": "Siyouh",
   "ar": "السيوح"
  },
  "fee": 7,
  "freeOver": 80,
  "minOrder": 30,
  "active": true
 },
 {
  "id": "z3",
  "name": {
   "en": "Other Sharjah areas",
   "ar": "مناطق أخرى في الشارقة"
  },
  "fee": 12,
  "freeOver": 150,
  "minOrder": 60,
  "active": true
 }
];
export const demoCoupons: Coupon[] = [
 {
  "code": "WELCOME10",
  "type": "percent",
  "value": 10,
  "minSubtotal": 40,
  "active": true,
 },
 {
  "code": "FREEDEL",
  "type": "freeDelivery",
  "value": 0,
  "minSubtotal": 30,
  "active": true,
 }
];
export const demoSettings: Settings = {
 "storeName": {
  "en": "Masaarna Supermarket",
  "ar": "مسارنا سوبرماركت"
 },
 "phone": "06 715 8201",
 "whatsapp": "+971 6 715 8201",
 "email": "",
 "address": {
  "en": "Tilal City · Siyouh · Sharjah",
  "ar": "مدينة تلال · ضاحية السيوح · الشارقة"
 },
 "mapUrl": "https://maps.app.goo.gl/x85fSjHpTBYRRX9b9",
 "talabatUrl": "https://tinyurl.com/masaarna",
 "instagram": "https://www.instagram.com/masaarnasupermarket",
 "tiktok": "https://www.tiktok.com/@masaarna.super.ma",
 "whatsappCommunity": "https://chat.whatsapp.com/Fi9CqLY2FINEZsLEsdvyLB",
 "googleReview": "https://search.google.com/local/writereview?placeid=ChIJOyNZvZaN9T4RgGUZ_xJ9zPs",
 "hours": {
  "en": "Daily 10:00 AM – 12:00 midnight",
  "ar": "يومياً 10:00 صباحاً – 12:00 منتصف الليل"
 },
 "vatRate": 5,
 "trn": "",
 "currency": "AED",
 "storeOpen": true,
 "pickup": true,
 "slotStart": 10,
 "slotEnd": 24,
 "slotHours": 2,
 "slotCapacity": 8,
 "sameDayCutoffMins": 60,
 "payments": {
  "cod": true,
  "ziina": false,
  "network": false,
  "tabby": false,
  "tamara": false
 },
 "lowStock": 5,
 "stockBuffer": 1,
 "shopLat": 25.2619552, "shopLng": 55.5870278, "deliveryRadiusKm": 2.5,
 "adminPin": "1234",
 "defaultLang": "ar",
 "phoneCountry": "+971",
 "autoStatus": true,
 "autoConfirmMins": 3,
 "prepLeadMins": 60,
 "completeAfterMins": 30,
 "pickupCompleteMins": 180,
 "pages": {}
};
