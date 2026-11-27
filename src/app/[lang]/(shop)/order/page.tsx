"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { OrderDone } from "@/components/shop/OrderViews";
function Inner() { return <OrderDone id={useSearchParams().get("id") || ""} />; }
export default function Page() { return <Suspense><Inner /></Suspense>; }
