import { NextResponse } from "next/server";
import { getClearedSessionCookieOptions } from "@/lib/auth";

export async function POST() {
  const response = NextResponse.json({ success: true, message: "Signed out." });
  response.cookies.set(getClearedSessionCookieOptions());
  return response;
}
