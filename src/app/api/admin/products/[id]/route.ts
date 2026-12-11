import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { mutateDb } from "@/lib/db";
import type { Product } from "@/lib/types";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const patch = (await req.json()) as Partial<Product>;

  const updated = await mutateDb((db) => {
    const idx = db.products.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    const current = db.products[idx];
    db.products[idx] = {
      ...current,
      ...patch,
      id: current.id,
      costPrice:
        patch.costPrice !== undefined
          ? Math.max(0, Number(patch.costPrice) || 0)
          : current.costPrice,
      sellPrice:
        patch.sellPrice !== undefined
          ? Math.max(0, Number(patch.sellPrice) || 0)
          : current.sellPrice,
      discountPct:
        patch.discountPct !== undefined
          ? Math.min(90, Math.max(0, Number(patch.discountPct) || 0)) || undefined
          : current.discountPct,
      stock:
        patch.stock !== undefined
          ? Math.max(0, Math.floor(Number(patch.stock) || 0))
          : current.stock,
      image:
        patch.image !== undefined &&
        (patch.image.startsWith("/") ||
          patch.image.startsWith("https://") ||
          patch.image.startsWith("http://") ||
          patch.image.startsWith("data:image/"))
          ? patch.image
          : current.image,
    };
    return db.products[idx];
  });

  if (!updated) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }
  return NextResponse.json({ product: updated });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;

  const removed = await mutateDb((db) => {
    const before = db.products.length;
    db.products = db.products.filter((p) => p.id !== id);
    return db.products.length < before;
  });

  if (!removed) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
