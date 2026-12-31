// Photo of a section until the shop chooses its own (Admin > Sections > Edit). Same list as src/config.mjs (CAT_PHOTOS) on the website.
const T = "https://talabat.dhmedia.io/image/", P = T + "product-information-management/", H = "https://masaarnasupermarket.ae/img/h/";
export const CAT_PHOTOS: Record<string, string> = {
  fruits: P + "6ac8d69c703fe32a62a485c9.jpg", veg: T + "talabat-nv/UAE/aswaaqfv/2598646000000.jpg", dairy: H + "halloumi.webp", meat: H + "chops.webp", mezze: H + "jar-olive.webp", sweets: H + "choc.webp",
  snacks: H + "pistachio.webp", pantry: H + "molasses.webp", spices: H + "zaatar.webp", drinks: P + "68664e22ef59b93f8809d2bb.jpg", ice: P + "6afe7db2b0053290107907cc.jpeg", care: P + "69fb28c36132b9812b63ebf9.png", home: H + "mosaic.webp",
};
export const catPhoto = (c: { id: string; image?: string }) => c.image || CAT_PHOTOS[c.id] || "";
export const smallPhoto = (u: string, w = 200) => (/dhmedia\.io|deliveryhero\.io/.test(u) ? u.split("?")[0] + "?width=" + w : u);
