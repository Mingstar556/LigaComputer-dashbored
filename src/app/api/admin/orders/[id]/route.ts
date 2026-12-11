import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { mutateDb } from "@/lib/db";
import type { OrderStatus } from "@/lib/types";

const ALLOWED_STATUSES: OrderStatus[] = [
  "Pending",
  "Paid",
  "Confirmed",
  "Shipped",
  "Delivered",
  "Cancelled",
];

const APPROVED_STATUSES: OrderStatus[] = ["Confirmed", "Shipped", "Delivered"];

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const body = (await req.json()) as { status?: OrderStatus };
  if (!body.status || !ALLOWED_STATUSES.includes(body.status)) {
    return NextResponse.json({ error: "Invalid order status" }, { status: 400 });
  }

  const outcome = await mutateDb((db) => {
    const found = db.orders.find((o) => o.id === id);
    if (!found) return { error: "Order not found", status: 404 as const };

    const nextStatus = body.status!;
    const shouldDeduct = APPROVED_STATUSES.includes(nextStatus);

    if (shouldDeduct && !found.stockDeducted) {
      for (const item of found.items) {
        const prod = db.products.find((p) => p.id === item.productId);
        if (prod && prod.stock < item.quantity) {
          return {
            error: `Insufficient stock for ${prod.title} (${prod.stock} left).`,
            status: 409 as const,
          };
        }
      }
      for (const item of found.items) {
        const prod = db.products.find((p) => p.id === item.productId);
        if (prod) prod.stock -= item.quantity;
      }
      found.stockDeducted = true;
    } else if (nextStatus === "Cancelled" && found.stockDeducted) {
      for (const item of found.items) {
        const prod = db.products.find((p) => p.id === item.productId);
        if (prod) prod.stock += item.quantity;
      }
      found.stockDeducted = false;
    }

    found.status = nextStatus;
    return { order: found, status: 200 as const };
  });

  if ("error" in outcome) {
    return NextResponse.json(
      { error: outcome.error },
      { status: outcome.status },
    );
  }
  return NextResponse.json({ order: outcome.order });
}
