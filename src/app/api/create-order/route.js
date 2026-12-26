import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { getRazorpayInstance } from "@/lib/razorpay";
import { calculateCartTotalsFromDB } from "@/lib/order-creation";
import { generateOrderNumber } from "@/lib/format";

export async function POST(request) {
  try {
    const auth = await requireAuth();
    if (auth.error) {
      return NextResponse.json(
        { error: "Please sign in to initiate payment." },
        { status: 401 }
      );
    }

    let body = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const currency =
      typeof body.currency === "string" && body.currency.trim()
        ? body.currency.trim().toUpperCase()
        : "INR";

    let amountPaise;
    if (body.useCart === true) {
      await connectDB();
      const computed = await calculateCartTotalsFromDB(
        auth.session.userId,
        Array.isArray(body.items) && body.items.length > 0 ? body.items : null
      );
      if (computed.error) {
        return NextResponse.json(
          { error: computed.error },
          { status: computed.status || 400 }
        );
      }
      amountPaise = computed.amountInPaise;
    } else {
      amountPaise = Math.round(Number(body.amount));
    }

    if (!Number.isFinite(amountPaise) || amountPaise < 100) {
      return NextResponse.json(
        { error: "Amount must be at least 100 paise (₹1.00)." },
        { status: 400 }
      );
    }

    const receipt =
      typeof body.receipt === "string" && body.receipt.trim()
        ? body.receipt.trim().slice(0, 40)
        : generateOrderNumber();

    const razorpay = getRazorpayInstance();
    const order = await razorpay.orders.create({
      amount: amountPaise,
      currency,
      receipt,
      notes: {
        userId: auth.session.userId,
      },
    });

    return NextResponse.json({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      receipt: order.receipt,
    });
  } catch (error) {
    console.error("POST /api/create-order error:", error);

    if (error?.code === "RAZORPAY_NOT_CONFIGURED") {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    const statusCode = error?.statusCode;
    if (statusCode === 401) {
      return NextResponse.json(
        { error: "Razorpay authentication failed. Please check API keys." },
        { status: 401 }
      );
    }

    if (statusCode === 400) {
      return NextResponse.json(
        {
          error:
            error?.error?.description ||
            "Invalid Razorpay order request parameters.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        error:
          error?.error?.description ||
          "Failed to create Razorpay payment order.",
      },
      { status: 500 }
    );
  }
}
