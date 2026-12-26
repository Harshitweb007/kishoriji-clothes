import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { connectDB, getDbErrorResponse } from "@/lib/db";
import {
  signSessionToken,
  getSessionCookieOptions,
  GUEST_CART_COOKIE_NAME,
} from "@/lib/auth";
import { loginSchema } from "@/lib/validators";
import { getVariantPricing } from "@/lib/format";
import User from "@/models/User";
import Cart from "@/models/Cart";
import Product from "@/models/Product";

export async function POST(request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials." },
        { status: 400 }
      );
    }

    await connectDB();

    const { email, password } = parsed.data;
    const user = await User.findOne({ email }).select("+password");

    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    // Merge guest MongoDB cart into user cart on login using size-specific stock
    const cookieStore = await cookies();
    const guestId = cookieStore.get(GUEST_CART_COOKIE_NAME)?.value;
    if (guestId) {
      const guestCart = await Cart.findOne({ guestId });
      if (guestCart && guestCart.items.length > 0) {
        let userCart = await Cart.findOne({ user: user._id });
        if (!userCart) {
          userCart = await Cart.create({ user: user._id, items: [] });
        }

        for (const gItem of guestCart.items) {
          const prod = await Product.findById(gItem.product)
            .select("price stock sizes isOnSale salePrice saleStartDate saleEndDate")
            .lean();
          if (!prod) continue;

          const variantInfo = getVariantPricing(prod, gItem.selectedSize);
          if (!variantInfo.matched || variantInfo.stock <= 0) continue;

          const existingIdx = userCart.items.findIndex(
            (uItem) =>
              uItem.product.toString() === gItem.product.toString() &&
              uItem.selectedSize === variantInfo.size &&
              uItem.selectedColor === gItem.selectedColor
          );

          const usedOtherColors = userCart.items
            .filter(
              (uItem, idx) =>
                idx !== existingIdx &&
                uItem.product.toString() === gItem.product.toString() &&
                uItem.selectedSize === variantInfo.size
            )
            .reduce((sum, uItem) => sum + uItem.quantity, 0);

          const allowedForLine = Math.max(0, variantInfo.stock - usedOtherColors);
          if (allowedForLine <= 0) continue;

          if (existingIdx > -1) {
            userCart.items[existingIdx].quantity = Math.min(
              allowedForLine,
              userCart.items[existingIdx].quantity + gItem.quantity
            );
          } else {
            userCart.items.push({
              product: gItem.product,
              quantity: Math.min(allowedForLine, gItem.quantity),
              selectedSize: variantInfo.size,
              selectedColor: gItem.selectedColor,
            });
          }
        }

        await userCart.save();
        await Cart.deleteOne({ _id: guestCart._id });
      }
    }

    const token = await signSessionToken({
      userId: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role,
    });

    const response = NextResponse.json({
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone || "",
        createdAt: user.createdAt,
      },
    });

    response.cookies.set({ ...getSessionCookieOptions(), value: token });
    return response;
  } catch (error) {
    console.error("Login error:", error);
    const dbErr = getDbErrorResponse(error);
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}
