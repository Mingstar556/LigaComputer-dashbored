import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { computeAnalytics } from "@/lib/store-rules";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = await readDb();
  return NextResponse.json({
    products: db.products,
    storeConfig: db.storeConfig,
    orders: db.orders,
    discounts: db.discounts || [],
    analytics: computeAnalytics(db.products, db.orders),
  });
}
