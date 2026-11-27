export { asset, cn, fmtDate, fmtSlot, fmtTime, money, waLink } from "@/lib/util";
import type { Bi, Lang } from "@/lib/types";
export const pickT = (lang: Lang, o?: Bi | null) => (o ? o[lang] || o.en || o.ar || "" : "");
