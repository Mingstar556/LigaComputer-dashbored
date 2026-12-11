import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { mutateDb } from "@/lib/db";
import type { DiscountCode } from "@/lib/types";

export async function POST(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await req.json()) as Partial<DiscountCode>;
  const code = body.code?.trim().toUpperCase();
  const type = body.type === "fixed" ? "fixed" : "percent";
  const value = Math.max(0, Number(body.value) || 0);

  if (!code || value <= 0) {
    return NextResponse.json(
      { error: "Valid code and positive discount value are required." },
      { status: 400 },
    );
  }
  if (type === "percent" && value > 90) {
    return NextResponse.json(
      { error: "Percentage discount cannot exceed 90%." },
      { status: 400 },
    );
  }

  const discounts = await mutateDb((db) => {
    const list = db.discounts || [];
    const existing = list.find((d) => d.code === code);
    if (existing) {
      existing.type = type;
      existing.value = value;
      existing.active = body.active !== false;
    } else {
      list.unshift({
        id: `disc-${Date.now()}`,
        code,
        type,
        value,
        active: body.active !== false,
      });
    }
    db.discounts = list;
    return list;
  });

  return NextResponse.json({ discounts }, { status: 201 });
}

export async function PATCH(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await req.json()) as { id?: string; active?: boolean };
  if (!body.id) {
    return NextResponse.json({ error: "Discount id required." }, { status: 400 });
  }
  const discounts = await mutateDb((db) => {
    const list = db.discounts || [];
    const target = list.find((d) => d.id === body.id);
    if (target && typeof body.active === "boolean") {
      target.active = body.active;
    }
    db.discounts = list;
    return list;
  });
  return NextResponse.json({ discounts });
}

export async function DELETE(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Discount id required." }, { status: 400 });
  }
  const discounts = await mutateDb((db) => {
    db.discounts = (db.discounts || []).filter((d) => d.id !== id);
    return db.discounts;
  });
  return NextResponse.json({ discounts });
}
