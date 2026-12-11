import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { mutateDb } from "@/lib/db";
import type { StoreConfig } from "@/lib/types";

export async function PATCH(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json()) as Partial<StoreConfig> & {
    renameCategory?: { from: string; to: string };
  };
  const { renameCategory, ...patch } = body;

  const updated = await mutateDb((db) => {
    if (renameCategory?.from && renameCategory?.to) {
      const from = renameCategory.from.trim();
      const to = renameCategory.to.trim();
      if (from && to && from !== to) {
        db.products.forEach((p) => {
          if (p.category === from) p.category = to;
        });
      }
    }

    db.storeConfig = {
      ...db.storeConfig,
      ...patch,
      khqrExchangeRate:
        patch.khqrExchangeRate !== undefined
          ? Math.max(1000, Number(patch.khqrExchangeRate) || 4050)
          : db.storeConfig.khqrExchangeRate,
    };
    return db.storeConfig;
  });

  return NextResponse.json({ storeConfig: updated });
}
