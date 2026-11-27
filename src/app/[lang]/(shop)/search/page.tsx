"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Listing } from "@/components/shop/Listing";
function Inner() { const q = useSearchParams().get("q") || ""; return <Listing kind="search" q={q} key={q} />; }
export default function Page() { return <Suspense><Inner /></Suspense>; }
