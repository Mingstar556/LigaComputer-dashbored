import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { mutateDb } from "@/lib/db";
import type { StoreConfig } from "@/lib/types";

export async function PATCH(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const patch = (await req.json()) as Partial<StoreConfig>;
  const updated = await mutateDb((db) => {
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
