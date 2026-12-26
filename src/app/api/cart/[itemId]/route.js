import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import mongoose from "mongoose";
import { connectDB, getDbErrorResponse } from "@/lib/db";
import { getSession, GUEST_CART_COOKIE_NAME } from "@/lib/auth";
import { getVariantPricing } from "@/lib/format";
import { formatPopulatedCart } from "@/lib/cart-helper";
import Cart from "@/models/Cart";
import Product from "@/models/Product";

const CART_PRODUCT_SELECT =
  "name slug brand price isOnSale salePrice saleStartDate saleEndDate images stock sizes colors";

async function getCartFilter() {
  const session = await getSession();
  if (session) return { user: session.userId };
  const cookieStore = await cookies();
  const guestId = cookieStore.get(GUEST_CART_COOKIE_NAME)?.value;
  return guestId ? { guestId } : null;
}

export async function PATCH(request, { params }) {
  try {
    const { itemId } = await params;
    if (!mongoose.Types.ObjectId.isValid(itemId)) {
      return NextResponse.json({ error: "Invalid cart item ID." }, { status: 400 });
    }

    const body = await request.json();
    await connectDB();

    const filter = await getCartFilter();
    if (!filter) {
      return NextResponse.json({ error: "Cart not found." }, { status: 404 });
    }

    const cart = await Cart.findOne(filter);
    if (!cart) {
      return NextResponse.json({ error: "Cart not found." }, { status: 404 });
    }

    const item = cart.items.id(itemId);
    if (!item) {
      return NextResponse.json({ error: "Item not found in cart." }, { status: 404 });
    }

    const product = await Product.findById(item.product).lean();
    if (!product) {
      cart.items.pull(itemId);
      await cart.save();
      return NextResponse.json(
        { error: "Product is no longer available and was removed." },
        { status: 404 }
      );
    }

    const targetSize = body.selectedSize
      ? String(body.selectedSize).trim()
      : item.selectedSize;
    const variantInfo = getVariantPricing(product, targetSize);

    if (!variantInfo.matched) {
      return NextResponse.json(
        { error: `Size "${targetSize}" is not available for this product.` },
        { status: 400 }
      );
    }

    const nextQty =
      body.quantity !== undefined ? parseInt(body.quantity, 10) : item.quantity;
    if (Number.isNaN(nextQty) || nextQty < 1) {
      return NextResponse.json(
        { error: "Quantity must be at least 1." },
        { status: 400 }
      );
    }

    if (variantInfo.stock <= 0) {
      return NextResponse.json(
        { error: `Size ${variantInfo.size} is currently out of stock.` },
        { status: 400 }
      );
    }

    const otherQtyForSameSize = cart.items
      .filter(
        (other) =>
          other._id.toString() !== item._id.toString() &&
          other.product.toString() === item.product.toString() &&
          other.selectedSize === variantInfo.size
      )
      .reduce((sum, other) => sum + other.quantity, 0);

    if (otherQtyForSameSize + nextQty > variantInfo.stock) {
      return NextResponse.json(
        {
          error: `Only ${variantInfo.stock} item(s) available in size ${variantInfo.size}.`,
        },
        { status: 400 }
      );
    }

    item.quantity = nextQty;
    item.selectedSize = variantInfo.size;
    if (body.selectedColor) {
      item.selectedColor = String(body.selectedColor).trim();
    }

    // Merge if changing size/color matches an existing cart line item
    const duplicate = cart.items.find(
      (other) =>
        other._id.toString() !== item._id.toString() &&
        other.product.toString() === item.product.toString() &&
        other.selectedSize === item.selectedSize &&
        other.selectedColor === item.selectedColor
    );

    if (duplicate) {
      duplicate.quantity = Math.min(
        variantInfo.stock,
        duplicate.quantity + item.quantity
      );
      cart.items.pull(item._id);
    }

    await cart.save();

    const populated = await Cart.findById(cart._id)
      .populate("items.product", CART_PRODUCT_SELECT)
      .lean();

    return NextResponse.json(formatPopulatedCart(populated));
  } catch (error) {
    console.error("PATCH /api/cart/[itemId] error:", error);
    const dbErr = getDbErrorResponse(error);
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}

export async function DELETE(_request, { params }) {
  try {
    const { itemId } = await params;
    if (!mongoose.Types.ObjectId.isValid(itemId)) {
      return NextResponse.json({ error: "Invalid cart item ID." }, { status: 400 });
    }

    await connectDB();
    const filter = await getCartFilter();
    if (!filter) {
      return NextResponse.json(formatPopulatedCart(null));
    }

    const cart = await Cart.findOne(filter);
    if (!cart) {
      return NextResponse.json(formatPopulatedCart(null));
    }

    cart.items.pull(itemId);
    await cart.save();

    const populated = await Cart.findById(cart._id)
      .populate("items.product", CART_PRODUCT_SELECT)
      .lean();

    return NextResponse.json(formatPopulatedCart(populated));
  } catch (error) {
    console.error("DELETE /api/cart/[itemId] error:", error);
    const dbErr = getDbErrorResponse(error);
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}
