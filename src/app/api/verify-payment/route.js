import { NextResponse } from "next/server";
import { connectDB, getDbErrorResponse } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { verifyRazorpaySignature } from "@/lib/razorpay";
import { createVerifiedOrder } from "@/lib/order-creation";
import { serializeOrder } from "@/lib/order-tracking";
import { checkoutSchema } from "@/lib/validators";
import Order from "@/models/Order";

export async function POST(request) {
  try {
    const auth = await requireAuth();
    if (auth.error) {
      return NextResponse.json(
        { error: "Please sign in to verify payment." },
        { status: 401 }
      );
    }

    let body = {};
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request payload." },
        { status: 400 }
      );
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json(
        {
          verified: false,
          error:
            "Missing required fields: razorpay_order_id, razorpay_payment_id, and razorpay_signature.",
        },
        { status: 400 }
      );
    }

    let isValid = false;
    try {
      isValid = verifyRazorpaySignature({
        orderId: razorpay_order_id,
        paymentId: razorpay_payment_id,
        signature: razorpay_signature,
      });
    } catch (cfgErr) {
      if (cfgErr?.code === "RAZORPAY_NOT_CONFIGURED") {
        return NextResponse.json(
          { verified: false, error: cfgErr.message },
          { status: 500 }
        );
      }
      throw cfgErr;
    }

    if (!isValid) {
      return NextResponse.json(
        {
          verified: false,
          error: "Payment signature verification failed. Payment not confirmed.",
        },
        { status: 400 }
      );
    }

    await connectDB();

    // Idempotency guard: if this verified payment already created an order, return it
    const existingByPayment = await Order.findOne({
      razorpayPaymentId: razorpay_payment_id,
      user: auth.session.userId,
    }).lean();
    if (existingByPayment) {
      return NextResponse.json({
        verified: true,
        success: true,
        order: serializeOrder(existingByPayment),
      });
    }

    // Checkout flow: shippingAddress provided -> create verified Paid order in MongoDB
    if (body.shippingAddress && typeof body.shippingAddress === "object") {
      const parsed = checkoutSchema.safeParse({
        ...body.shippingAddress,
        paymentMethod: "ONLINE",
      });
      if (!parsed.success) {
        return NextResponse.json(
          {
            verified: true,
            error:
              parsed.error.issues[0]?.message ||
              "Invalid shipping details after payment.",
            issues: parsed.error.issues,
          },
          { status: 400 }
        );
      }

      const { fullName, email, phone, address, city, state, pinCode, items } =
        parsed.data;

      const created = await createVerifiedOrder({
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
        paymentMethod: "ONLINE",
        paymentStatus: "Paid",
        razorpayMeta: {
          orderId: razorpay_order_id,
          paymentId: razorpay_payment_id,
          signature: razorpay_signature,
        },
      });

      if (created.error) {
        return NextResponse.json(
          { verified: true, error: created.error },
          { status: created.status || 400 }
        );
      }

      return NextResponse.json({
        verified: true,
        success: true,
        order: serializeOrder(created.order),
      });
    }

    // Standalone verification flow: if an existing order references this razorpayOrderId, mark it Paid
    const existingByOrder = await Order.findOne({
      razorpayOrderId: razorpay_order_id,
      user: auth.session.userId,
    });
    if (existingByOrder) {
      existingByOrder.paymentStatus = "Paid";
      existingByOrder.razorpayPaymentId = razorpay_payment_id;
      existingByOrder.razorpaySignature = razorpay_signature;
      await existingByOrder.save();
      return NextResponse.json({
        verified: true,
        success: true,
        order: serializeOrder(existingByOrder),
      });
    }

    return NextResponse.json({
      verified: true,
      success: true,
      order_id: razorpay_order_id,
      payment_id: razorpay_payment_id,
    });
  } catch (error) {
    console.error("POST /api/verify-payment error:", error);
    const dbErr = getDbErrorResponse(error);
    return NextResponse.json(
      { verified: false, error: dbErr.message },
      { status: dbErr.status }
    );
  }
}
