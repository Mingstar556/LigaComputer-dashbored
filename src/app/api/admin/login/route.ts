import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  createAdminSessionValue,
  DEMO_ADMIN_PASS,
  DEMO_ADMIN_USER,
} from "@/lib/auth";

export async function POST(req: Request) {
  let body: { username?: string; password?: string };
  try {
    body = (await req.json()) as { username?: string; password?: string };
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const username = body.username?.trim() || "";
  const password = body.password || "";

  if (username !== DEMO_ADMIN_USER || password !== DEMO_ADMIN_PASS) {
    return NextResponse.json(
      { error: "Invalid admin username or password." },
      { status: 401 },
    );
  }

  const res = NextResponse.json({ ok: true, username });
  res.cookies.set(ADMIN_COOKIE_NAME, createAdminSessionValue(username), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
