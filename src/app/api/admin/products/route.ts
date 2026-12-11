import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { mutateDb } from "@/lib/db";
import type { Product } from "@/lib/types";

function sanitizeImage(raw?: string): string {
  const val = raw?.trim() || "";
  if (!val) return "/products/pc-tower.svg";
  if (
    val.startsWith("/") ||
    val.startsWith("https://") ||
    val.startsWith("http://") ||
    val.startsWith("data:image/")
  ) {
    return val;
  }
  return "/products/pc-tower.svg";
}

export async function POST(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: Partial<Product>;
  try {
    body = (await req.json()) as Partial<Product>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const title = body.title?.trim();
  const category = body.category?.trim();

  if (!title || !category) {
    return NextResponse.json(
      { error: "Product title and category are required." },
      { status: 400 },
    );
  }

  const costPrice = Math.max(0, Number(body.costPrice) || 0);
  const sellPrice = Math.max(0, Number(body.sellPrice) || 0);
  const discountPct = Math.min(90, Math.max(0, Number(body.discountPct) || 0));
  const stock = Math.max(0, Math.floor(Number(body.stock) || 0));

  try {
    const created = await mutateDb((db) => {
      const categories = db.storeConfig.categories || [];
      if (!categories.includes(category)) {
        categories.push(category);
        db.storeConfig.categories = categories;
        if (!db.storeConfig.enabledCategories.includes(category)) {
          db.storeConfig.enabledCategories.push(category);
        }
      }

      const product: Product = {
        id: `liga-${Date.now()}`,
        sku: body.sku?.trim() || `LC-${String(Date.now()).slice(-5)}`,
        title,
        category,
        costPrice,
        sellPrice,
        discountPct: discountPct > 0 ? discountPct : undefined,
        stock,
        image: sanitizeImage(body.image),
        badge: body.badge?.trim() || undefined,
        featured: Boolean(body.featured),
        active: body.active !== false,
        specs: body.specs?.trim() || "Standard Liga Computer specification",
        description: body.description?.trim() || "",
        aspectRatio: body.aspectRatio || "square",
        createdAt: new Date().toISOString(),
      };
      db.products.unshift(product);
      return product;
    });

    return NextResponse.json({ product: created }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Database error while saving product.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
