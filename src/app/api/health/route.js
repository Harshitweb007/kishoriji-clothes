import { NextResponse } from "next/server";
import { SITE_CONFIG } from "@/lib/constants";
import { connectDB, isMongoConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const hasMongoUri = isMongoConfigured();
  let dbConnected = false;
  let dbError = null;

  if (hasMongoUri) {
    try {
      await connectDB();
      dbConnected = true;
    } catch (error) {
      dbError = {
        name: error?.name || "Error",
        code: error?.code || null,
        // Never leak the connection URI or credentials
        message: String(error?.message || "Connection failed").replace(
          /mongodb(\+srv)?:\/\/\S+/gi,
          "[redacted]"
        ),
      };
    }
  }

  return NextResponse.json(
    {
      status: dbConnected ? "ok" : "degraded",
      app: SITE_CONFIG.name,
      hasMongoUri,
      dbConnected,
      dbError,
      timestamp: new Date().toISOString(),
    },
    { status: dbConnected ? 200 : 503 }
  );
}
