import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { mutateDb } from "@/lib/db";
import { CATEGORIES, type Category, type Product } from "@/lib/types";

export async function POST(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json()) as Partial<Product>;
  const title = body.title?.trim();
  const category = body.category as Category;

  if (!title || !CATEGORIES.includes(category)) {
    return NextResponse.json(
      { error: "Product title and valid category are required." },
      { status: 400 },
    );
  }

  const costPrice = Math.max(0, Number(body.costPrice) || 0);
  const sellPrice = Math.max(0, Number(body.sellPrice) || 0);
  const stock = Math.max(0, Math.floor(Number(body.stock) || 0));

  const created = await mutateDb((db) => {
    const product: Product = {
      id: `liga-${Date.now()}`,
      sku: body.sku?.trim() || `LC-${String(Date.now()).slice(-5)}`,
      title,
      category,
      costPrice,
      sellPrice,
      stock,
      image: body.image?.trim() || "/products/pc-tower.svg",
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
}
