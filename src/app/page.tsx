import { redirect } from "next/navigation";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";
import { isAdminAuthenticated } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { computeAnalytics } from "@/lib/store-rules";

export const dynamic = "force-dynamic";

export default async function DashboardHomePage() {
  const authed = await isAdminAuthenticated();
  if (!authed) {
    redirect("/login");
  }

  const db = await readDb();
  const analytics = computeAnalytics(db.products, db.orders);

  return (
    <AdminDashboardClient
      initialProducts={db.products}
      initialConfig={db.storeConfig}
      initialOrders={db.orders}
      initialDiscounts={db.discounts || []}
      initialAnalytics={analytics}
    />
  );
}
