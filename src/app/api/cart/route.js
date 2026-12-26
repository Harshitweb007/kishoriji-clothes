import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "node:crypto";
import mongoose from "mongoose";
import { connectDB, getDbErrorResponse } from "@/lib/db";
import { getSession, GUEST_CART_COOKIE_NAME, shouldUseSecureCookie } from "@/lib/auth";
import { getVariantPricing } from "@/lib/format";
import { formatPopulatedCart } from "@/lib/cart-helper";
import { cartItemSchema } from "@/lib/validators";
import Cart from "@/models/Cart";
import Product from "@/models/Product";

const CART_PRODUCT_SELECT =
  "name slug brand price isOnSale salePrice saleStartDate saleEndDate images stock sizes colors";

async function resolveCartOwner(createGuestIfMissing = false) {
  const session = await getSession();
  if (session) {
    return { filter: { user: session.userId }, newGuestId: null, isUser: true };
  }
  const cookieStore = await cookies();
  let guestId = cookieStore.get(GUEST_CART_COOKIE_NAME)?.value;
  let newGuestId = null;

  if (!guestId && createGuestIfMissing) {
    guestId = `guest_${crypto.randomUUID()}`;
    newGuestId = guestId;
  }

  return {
    filter: guestId ? { guestId } : null,
    newGuestId,
    isUser: false,
  };
}

export async function GET() {
  try {
    await connectDB();
    const { filter } = await resolveCartOwner(false);
    if (!filter) {
      return NextResponse.json(formatPopulatedCart(null));
    }

    const cart = await Cart.findOne(filter)
      .populate("items.product", CART_PRODUCT_SELECT)
      .lean();

    return NextResponse.json(formatPopulatedCart(cart));
  } catch (error) {
    console.error("GET /api/cart error:", error);
    const dbErr = getDbErrorResponse(error);
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const parsed = cartItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid cart item." },
        { status: 400 }
      );
    }

    const { productId, quantity, selectedSize, selectedColor } = parsed.data;
    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return NextResponse.json({ error: "Invalid product ID." }, { status: 400 });
    }

    await connectDB();

    const product = await Product.findById(productId).lean();
    if (!product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    const variantInfo = getVariantPricing(product, selectedSize);
    if (!variantInfo.matched) {
      return NextResponse.json(
        { error: `Size "${selectedSize}" is not available for this product.` },
        { status: 400 }
      );
    }

    if (variantInfo.stock <= 0) {
      return NextResponse.json(
        { error: `Size ${variantInfo.size} is currently out of stock.` },
        { status: 400 }
      );
    }

    const { filter, newGuestId, isUser } = await resolveCartOwner(true);
    let cart = await Cart.findOne(filter);
    if (!cart) {
      cart = new Cart({
        ...(isUser ? { user: filter.user } : { guestId: filter.guestId }),
        items: [],
      });
    }

    // Track total quantity already in cart for this product + size (across colors)
    const alreadyInCartForSize = cart.items
      .filter(
        (item) =>
          item.product.toString() === productId &&
          item.selectedSize === variantInfo.size
      )
      .reduce((sum, item) => sum + item.quantity, 0);

    if (alreadyInCartForSize + quantity > variantInfo.stock) {
      const remaining = Math.max(0, variantInfo.stock - alreadyInCartForSize);
      return NextResponse.json(
        {
          error:
            remaining > 0
              ? `Only ${remaining} more item(s) available in size ${variantInfo.size}.`
              : `Maximum stock (${variantInfo.stock}) for size ${variantInfo.size} is already in your bag.`,
        },
        { status: 400 }
      );
    }

    // Separate cart item if size OR color differs
    const existingIndex = cart.items.findIndex(
      (item) =>
        item.product.toString() === productId &&
        item.selectedSize === variantInfo.size &&
        item.selectedColor === selectedColor
    );

    if (existingIndex > -1) {
      cart.items[existingIndex].quantity += quantity;
    } else {
      cart.items.push({
        product: productId,
        quantity,
        selectedSize: variantInfo.size,
        selectedColor,
      });
    }

    await cart.save();

    const populated = await Cart.findById(cart._id)
      .populate("items.product", CART_PRODUCT_SELECT)
      .lean();

    const response = NextResponse.json(formatPopulatedCart(populated), {
      status: 201,
    });

    if (newGuestId) {
      response.cookies.set({
        name: GUEST_CART_COOKIE_NAME,
        value: newGuestId,
        httpOnly: true,
        sameSite: "lax",
        secure: shouldUseSecureCookie(),
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }

    return response;
  } catch (error) {
    console.error("POST /api/cart error:", error);
    const dbErr = getDbErrorResponse(error);
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}
