import {
  calculateOrderTotals,
  generateOrderNumber,
  getVariantPricing,
  isStructuredSizesProduct,
} from "@/lib/format";
import { ORDER_STATUS_MESSAGES } from "@/lib/order-tracking";
import Order from "@/models/Order";
import Cart from "@/models/Cart";
import Product from "@/models/Product";

/**
 * Computes authoritative payable totals directly from live DB products & active sales.
 * Never trusts client-supplied prices or totals.
 */
export async function calculateCartTotalsFromDB(userId, explicitItems = null) {
  let rawItems = [];
  let shouldClearCart = false;

  if (Array.isArray(explicitItems) && explicitItems.length > 0) {
    rawItems = explicitItems;
  } else {
    const cart = await Cart.findOne({ user: userId }).lean();
    if (!cart || !Array.isArray(cart.items) || cart.items.length === 0) {
      return {
        error: "Your cart is empty. Add products before checking out.",
        status: 400,
      };
    }
    rawItems = cart.items.map((item) => ({
      productId: item.product.toString(),
      quantity: item.quantity,
      selectedSize: item.selectedSize,
      selectedColor: item.selectedColor,
    }));
    shouldClearCart = true;
  }

  let subtotal = 0;
  const now = new Date();

  for (const item of rawItems) {
    const prod = await Product.findById(item.productId).lean();
    if (!prod) {
      return {
        error: "A product in your cart is no longer available.",
        status: 400,
      };
    }

    const variantInfo = getVariantPricing(prod, item.selectedSize, now);
    if (!variantInfo.matched) {
      return {
        error: `Size "${item.selectedSize}" is not available for ${prod.name}.`,
        status: 400,
      };
    }

    if (variantInfo.stock < item.quantity) {
      return {
        error: `${prod.name} (Size ${variantInfo.size}) does not have enough stock.`,
        status: 400,
      };
    }

    subtotal += variantInfo.effectivePrice * item.quantity;
  }

  const totals = calculateOrderTotals(subtotal);
  return {
    rawItems,
    shouldClearCart,
    totals,
    amountInPaise: Math.round(totals.totalAmount * 100),
  };
}

export async function rollbackStock(decremented) {
  for (const prev of decremented) {
    if (prev.structured) {
      await Product.findOneAndUpdate(
        { _id: prev.productId, "sizes.size": prev.size },
        {
          $inc: {
            "sizes.$.stock": prev.quantity,
            stock: prev.quantity,
            soldCount: -prev.quantity,
          },
        }
      );
    } else {
      await Product.findByIdAndUpdate(prev.productId, {
        $inc: { stock: prev.quantity, soldCount: -prev.quantity },
      });
    }
  }
}

/**
 * Atomically decrements stock, verifies live DB prices, creates the Order with
 * initial tracking history, and clears the user's cart if ordered from cart.
 */
export async function createVerifiedOrder({
  userId,
  shippingAddress,
  explicitItems = null,
  paymentMethod = "COD",
  paymentStatus = "Pending",
  razorpayMeta = null,
}) {
  let rawItems = [];
  let shouldClearCart = false;

  if (Array.isArray(explicitItems) && explicitItems.length > 0) {
    rawItems = explicitItems;
  } else {
    const cart = await Cart.findOne({ user: userId }).lean();
    if (!cart || !Array.isArray(cart.items) || cart.items.length === 0) {
      return {
        error: "Your cart is empty. Add products before checking out.",
        status: 400,
      };
    }
    rawItems = cart.items.map((item) => ({
      productId: item.product.toString(),
      quantity: item.quantity,
      selectedSize: item.selectedSize,
      selectedColor: item.selectedColor,
    }));
    shouldClearCart = true;
  }

  const verifiedItems = [];
  let subtotal = 0;
  const decrementedProducts = [];
  const now = new Date();

  for (const item of rawItems) {
    const existingProd = await Product.findById(item.productId).lean();
    if (!existingProd) {
      await rollbackStock(decrementedProducts);
      return {
        error: "A product in your cart is no longer available.",
        status: 400,
      };
    }

    const structured = isStructuredSizesProduct(existingProd);
    const variantInfo = getVariantPricing(existingProd, item.selectedSize, now);

    if (!variantInfo.matched) {
      await rollbackStock(decrementedProducts);
      return {
        error: `Size "${item.selectedSize}" is not available for ${existingProd.name}.`,
        status: 400,
      };
    }

    let updatedProduct = null;

    if (structured) {
      updatedProduct = await Product.findOneAndUpdate(
        {
          _id: item.productId,
          sizes: {
            $elemMatch: {
              size: variantInfo.size,
              stock: { $gte: item.quantity },
            },
          },
        },
        {
          $inc: {
            "sizes.$.stock": -item.quantity,
            stock: -item.quantity,
            soldCount: item.quantity,
          },
        },
        { returnDocument: "after" }
      ).lean();
    } else {
      updatedProduct = await Product.findOneAndUpdate(
        { _id: item.productId, stock: { $gte: item.quantity } },
        { $inc: { stock: -item.quantity, soldCount: item.quantity } },
        { returnDocument: "after" }
      ).lean();
    }

    if (!updatedProduct) {
      await rollbackStock(decrementedProducts);
      return {
        error: `${existingProd.name} (Size ${variantInfo.size}) does not have enough stock.`,
        status: 400,
      };
    }

    decrementedProducts.push({
      productId: updatedProduct._id,
      size: variantInfo.size,
      quantity: item.quantity,
      structured,
    });

    const unitPrice = variantInfo.effectivePrice;
    subtotal += unitPrice * item.quantity;

    verifiedItems.push({
      product: updatedProduct._id,
      name: updatedProduct.name,
      image: updatedProduct.images?.[0] || "",
      price: unitPrice,
      selectedSize: variantInfo.size,
      selectedColor: item.selectedColor,
      quantity: item.quantity,
    });
  }

  const totals = calculateOrderTotals(subtotal);

  let orderNumber = generateOrderNumber();
  while (await Order.exists({ orderNumber })) {
    orderNumber = generateOrderNumber();
  }

  const order = await Order.create({
    orderNumber,
    user: userId,
    items: verifiedItems,
    shippingAddress,
    subtotal: totals.subtotal,
    deliveryCharge: totals.deliveryCharge,
    totalAmount: totals.totalAmount,
    paymentMethod,
    paymentStatus,
    orderStatus: "Order Received",
    estimatedDeliveryDate: null,
    deliveredAt: null,
    trackingHistory: [
      {
        status: "Order Received",
        message:
          paymentStatus === "Paid"
            ? `${ORDER_STATUS_MESSAGES["Order Received"]} Payment verified via Razorpay.`
            : ORDER_STATUS_MESSAGES["Order Received"],
        updatedAt: now,
        updatedBy: userId,
      },
    ],
    ...(razorpayMeta
      ? {
          razorpayOrderId: razorpayMeta.orderId || "",
          razorpayPaymentId: razorpayMeta.paymentId || "",
          razorpaySignature: razorpayMeta.signature || "",
        }
      : {}),
  });

  if (shouldClearCart) {
    await Cart.findOneAndUpdate({ user: userId }, { $set: { items: [] } });
  }

  return { order };
}
