import { NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { rateLimit } from "@/lib/rateLimit";
import { buildAdminCookie } from "@/lib/adminAuth";
import { isOwnerEmail } from "@/lib/entitlements";

function sameSecret(a, b) {
  const ha = createHash("sha256").update(String(a)).digest();
  const hb = createHash("sha256").update(String(b)).digest();
  return timingSafeEqual(ha, hb);
}

export async function POST(request) {
  const limited = rateLimit({ request, keyPrefix: "admin_login", limit: 10, windowMs: 15 * 60 * 1000 });
  if (!limited.ok) {
    return NextResponse.json({ detail: "Too many attempts. Try again later." }, { status: 429 });
  }
  const body = await request.json().catch(() => ({}));
  const email = String(body?.email || "").trim().toLowerCase();
  const secret = String(body?.secret || body?.password || "").trim();

  if (!email || !secret) {
    return NextResponse.json({ detail: "Email and secret are required" }, { status: 400 });
  }

  const adminSecret = String(process.env.ADMIN_SECRET || "").trim();
  if (!adminSecret) {
    return NextResponse.json({ detail: "Admin login unavailable" }, { status: 500 });
  }

  if (!sameSecret(secret, adminSecret)) {
    return NextResponse.json({ detail: "Invalid credentials" }, { status: 401 });
  }

  if (!isOwnerEmail(email)) {
    return NextResponse.json({ detail: "Not authorized" }, { status: 403 });
  }

  const cookie = buildAdminCookie({ email });
  if (!cookie) {
    return NextResponse.json({ detail: "Failed to create session" }, { status: 500 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(cookie);
  return response;
}
