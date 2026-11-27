"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Track } from "@/components/shop/OrderViews";
function Inner() { return <Track initialNumber={useSearchParams().get("n") || ""} />; }
export default function Page() { return <Suspense><Inner /></Suspense>; }
