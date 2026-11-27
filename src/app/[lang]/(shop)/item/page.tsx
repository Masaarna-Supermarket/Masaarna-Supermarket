"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ProductPage } from "@/components/shop/ProductPage";
function Inner() { return <ProductPage id={useSearchParams().get("id") || ""} />; }
export default function Page() { return <Suspense><Inner /></Suspense>; }
