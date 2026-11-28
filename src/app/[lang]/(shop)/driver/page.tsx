"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { DriverPage } from "@/components/shop/DriverPage";
function Inner() { const q = useSearchParams(); return <DriverPage id={q.get("o") || ""} token={q.get("t") || ""} />; }
export default function Page() { return <Suspense><Inner /></Suspense>; }
