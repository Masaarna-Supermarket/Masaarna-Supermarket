import { AdminApp } from "@/components/admin/AdminApp";
import type { Lang } from "@/lib/types";
export const metadata = { title: "Admin | مسارنا", robots: { index: false, follow: false } };
export default async function Page({ params }: PageProps<"/[lang]/admin">) { const { lang } = await params; return <AdminApp lang={lang as Lang} />; }
