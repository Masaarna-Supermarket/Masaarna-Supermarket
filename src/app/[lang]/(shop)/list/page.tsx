"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Listing } from "@/components/shop/Listing";
import type { ListKey } from "@/lib/catalog-helpers";
function Inner() { const k = (useSearchParams().get("k") || "popular") as ListKey; const key: ListKey = ["popular", "best", "new"].includes(k) ? k : "popular"; return <Listing kind="list" listKey={key} key={key} />; }
export default function Page() { return <Suspense><Inner /></Suspense>; }
