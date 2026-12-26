import { NextResponse } from "next/server";
import { connectDB, getDbErrorResponse } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { checkoutSchema } from "@/lib/validators";
import { createVerifiedOrder } from "@/lib/order-creation";
import { serializeOrder } from "@/lib/order-tracking";
import Order from "@/models/Order";
import "@/models/User";

export async function GET(request) {
  try {
    const auth = await requireAuth();
    if (auth.error) {
      return NextResponse.json(
        { error: auth.error.message },
        { status: auth.error.status }
      );
    }

    await connectDB();

    const { searchParams } = new URL(request.url);
    const wantsAll = searchParams.get("all") === "true";

    const filter =
      wantsAll && auth.session.role === "admin"
        ? {}
        : { user: auth.session.userId };

    const orders = await Order.find(filter)
      .sort({ createdAt: -1 })
      .populate("user", "name email phone")
      .populate("trackingHistory.updatedBy", "name email role")
      .lean();

    return NextResponse.json({ orders: orders.map(serializeOrder) });
  } catch (error) {
    console.error("GET /api/orders error:", error);
    const dbErr = getDbErrorResponse(error);
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAuth();
    if (auth.error) {
      return NextResponse.json(
        { error: "Please sign in to place your order." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Invalid shipping details.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    await connectDB();

    const {
      fullName,
      email,
      phone,
      address,
      city,
      state,
      pinCode,
      paymentMethod,
      items,
    } = parsed.data;

    const result = await createVerifiedOrder({
      userId: auth.session.userId,
      shippingAddress: {
        fullName,
        email,
        phone,
        address,
        city,
        state,
        pinCode,
      },
      explicitItems: items && items.length > 0 ? items : null,
      paymentMethod: paymentMethod === "ONLINE" ? "ONLINE" : "COD",
      paymentStatus: "Pending",
    });

    if (result.error) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json(
      { order: serializeOrder(result.order) },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/orders error:", error);
    const dbErr = getDbErrorResponse(error);
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}
