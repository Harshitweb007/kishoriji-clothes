import { NextResponse } from "next/server";
import { SITE_CONFIG } from "@/lib/constants";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    app: SITE_CONFIG.name,
    phase: 1,
    message: "Next.js API route is working properly.",
    timestamp: new Date().toISOString(),
  });
}
