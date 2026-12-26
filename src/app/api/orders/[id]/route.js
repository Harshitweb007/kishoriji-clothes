import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB, getDbErrorResponse } from "@/lib/db";
import { requireAuth, requireAdmin } from "@/lib/auth";
import { orderStatusUpdateSchema } from "@/lib/validators";
import {
  getDefaultStatusMessage,
  isValidOrderTransition,
  normalizeOrderStatus,
  serializeOrder,
} from "@/lib/order-tracking";
import Order from "@/models/Order";
import Product from "@/models/Product";
import "@/models/User";

function isTransactionUnsupportedError(error) {
  const msg = String(error?.message || "");
  return (
    msg.includes("Transaction numbers are only allowed on a replica set") ||
    msg.includes("does not support transactions") ||
    error?.code === 20
  );
}

async function restoreOrderStock(items, session = null) {
  const opts = session ? { session } : {};
  for (const item of items) {
    const prod = await Product.findById(item.product, null, opts).select("sizes").lean();
    if (!prod) continue;
    const structured =
      Array.isArray(prod.sizes) &&
      prod.sizes.length > 0 &&
      typeof prod.sizes[0] === "object" &&
      Boolean(prod.sizes[0]?.size);

    if (structured) {
      await Product.findOneAndUpdate(
        { _id: item.product, "sizes.size": item.selectedSize },
        {
          $inc: {
            "sizes.$.stock": item.quantity,
            stock: item.quantity,
            soldCount: -item.quantity,
          },
        },
        opts
      );
    } else {
      await Product.findByIdAndUpdate(
        item.product,
        {
          $inc: { stock: item.quantity, soldCount: -item.quantity },
        },
        opts
      );
    }
  }
}

export async function GET(_request, { params }) {
  try {
    const auth = await requireAuth();
    if (auth.error) {
      return NextResponse.json(
        { error: auth.error.message },
        { status: auth.error.status }
      );
    }

    const { id } = await params;
    await connectDB();

    const query = mongoose.Types.ObjectId.isValid(id)
      ? { _id: id }
      : { orderNumber: id };

    const order = await Order.findOne(query)
      .populate("user", "name email phone")
      .populate("trackingHistory.updatedBy", "name email role")
      .lean();

    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const ownerId =
      typeof order.user === "object" && order.user?._id
        ? order.user._id.toString()
        : String(order.user);

    if (auth.session.role !== "admin" && ownerId !== auth.session.userId) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    return NextResponse.json({ order: serializeOrder(order) });
  } catch (error) {
    console.error("GET /api/orders/[id] error:", error);
    const dbErr = getDbErrorResponse(error);
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}

export async function PATCH(request, { params }) {
  try {
    const auth = await requireAdmin();
    if (auth.error) {
      return NextResponse.json(
        { error: auth.error.message },
        { status: auth.error.status }
      );
    }

    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid order ID." }, { status: 400 });
    }

    const body = await request.json();
    const parsed = orderStatusUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid status update." },
        { status: 400 }
      );
    }

    await connectDB();

    const { orderStatus: requestedStatus, message, estimatedDeliveryDate, paymentStatus } =
      parsed.data;

    async function applyUpdate(session = null) {
      const opts = session ? { session } : {};
      const existing = await Order.findById(id, null, opts);
      if (!existing) {
        return { error: "Order not found.", status: 404 };
      }

      const prevNormalized = normalizeOrderStatus(existing.orderStatus);
      // Normalize any legacy stored status before Mongoose enum validation on save
      existing.orderStatus = prevNormalized;

      // Ensure legacy orders with empty trackingHistory retain their initial Order Received record
      if (!Array.isArray(existing.trackingHistory) || existing.trackingHistory.length === 0) {
        existing.trackingHistory = [
          {
            status: "Order Received",
            message: getDefaultStatusMessage("Order Received"),
            updatedAt: existing.createdAt || new Date(),
            updatedBy: null,
          },
        ];
        if (prevNormalized !== "Order Received") {
          existing.trackingHistory.push({
            status: prevNormalized,
            message: getDefaultStatusMessage(prevNormalized),
            updatedAt: existing.deliveredAt || existing.updatedAt || existing.createdAt || new Date(),
            updatedBy: null,
          });
        }
      }

      const now = new Date();
      let statusChanged = false;

      if (requestedStatus !== undefined) {
        if (requestedStatus === prevNormalized) {
          // If only updating delivery date / payment status alongside same status, skip duplicate history push
          if (estimatedDeliveryDate === undefined && paymentStatus === undefined) {
            return {
              error: `Order is already marked as "${requestedStatus}".`,
              status: 400,
            };
          }
        } else {
          if (!isValidOrderTransition(prevNormalized, requestedStatus)) {
            return {
              error: `Cannot change order status from "${prevNormalized}" to "${requestedStatus}".`,
              status: 400,
            };
          }

          if (requestedStatus === "Cancelled") {
            await restoreOrderStock(existing.items, session);
          }

          existing.orderStatus = requestedStatus;
          statusChanged = true;

          if (requestedStatus === "Delivered" && !existing.deliveredAt) {
            existing.deliveredAt = now;
          }

          if (
            requestedStatus === "Delivered" &&
            existing.paymentMethod === "COD" &&
            paymentStatus === undefined
          ) {
            existing.paymentStatus = "Paid";
          }

          // Guard against duplicate consecutive tracking history entries
          const lastEntry = existing.trackingHistory[existing.trackingHistory.length - 1];
          if (!lastEntry || lastEntry.status !== requestedStatus) {
            existing.trackingHistory.push({
              status: requestedStatus,
              message: message?.trim() || getDefaultStatusMessage(requestedStatus),
              updatedAt: now,
              updatedBy: auth.session.userId,
            });
          }
        }
      }

      if (estimatedDeliveryDate !== undefined) {
        existing.estimatedDeliveryDate = estimatedDeliveryDate;
      }

      if (paymentStatus !== undefined) {
        existing.paymentStatus = paymentStatus;
      }

      await existing.save(opts);

      return { id: existing._id, statusChanged };
    }

    let result;
    const shouldUseTransaction = requestedStatus === "Cancelled";
    if (shouldUseTransaction) {
      const session = await mongoose.startSession();
      try {
        await session.withTransaction(async () => {
          result = await applyUpdate(session);
          if (result?.error) {
            throw Object.assign(new Error(result.error), { __handledStatus: result.status });
          }
        });
      } catch (txErr) {
        if (txErr?.__handledStatus) {
          return NextResponse.json({ error: txErr.message }, { status: txErr.__handledStatus });
        }
        if (isTransactionUnsupportedError(txErr)) {
          result = await applyUpdate(null);
        } else {
          throw txErr;
        }
      } finally {
        await session.endSession();
      }
    } else {
      result = await applyUpdate(null);
    }

    if (result?.error) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const updated = await Order.findById(result.id)
      .populate("user", "name email phone")
      .populate("trackingHistory.updatedBy", "name email role")
      .lean();

    return NextResponse.json({ order: serializeOrder(updated) });
  } catch (error) {
    console.error("PATCH /api/orders/[id] error:", error);
    const dbErr = getDbErrorResponse(error);
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}
