import { redirect } from "next/navigation";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";
import { isAdminAuthenticated } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { computeAnalytics } from "@/lib/store-rules";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  if (!(await isAdminAuthenticated())) redirect("/login");
  const db = await readDb();
  return (
    <AdminDashboardClient
      initialTab="analytics"
      initialProducts={db.products}
      initialConfig={db.storeConfig}
      initialOrders={db.orders}
      initialDiscounts={db.discounts || []}
      initialAnalytics={computeAnalytics(db.products, db.orders)}
    />
  );
}
