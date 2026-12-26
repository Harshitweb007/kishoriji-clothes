import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB, getDbErrorResponse } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import {
  isStructuredSizesProduct,
  normalizeProductSizes,
  slugify,
} from "@/lib/format";
import { productSchema, quickSaleUpdateSchema } from "@/lib/validators";
import Product from "@/models/Product";

function syncProductSummaryFields(data) {
  if (!isStructuredSizesProduct(data)) {
    return data;
  }

  const normalized = data.sizes.map((sv) => ({
    size: String(sv.size).trim(),
    price: Number(sv.price),
    salePrice:
      sv.salePrice === null || sv.salePrice === undefined || sv.salePrice === ""
        ? null
        : Number(sv.salePrice),
    stock: Math.max(0, parseInt(sv.stock ?? 0, 10) || 0),
  }));

  const minPrice = Math.min(...normalized.map((sv) => sv.price));
  const totalStock = normalized.reduce((sum, sv) => sum + sv.stock, 0);
  const validSales = normalized
    .filter((sv) => sv.salePrice !== null && sv.salePrice < sv.price)
    .map((sv) => sv.salePrice);

  return {
    ...data,
    sizes: normalized,
    price: Number.isFinite(minPrice) ? minPrice : data.price,
    salePrice: validSales.length > 0 ? Math.min(...validSales) : null,
    stock: totalStock,
  };
}

export async function GET(_request, { params }) {
  try {
    const { id } = await params;
    await connectDB();

    const query = mongoose.Types.ObjectId.isValid(id)
      ? { _id: id }
      : { slug: String(id).toLowerCase() };

    const product = await Product.findOne(query).lean();
    if (!product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    const related = await Product.find({
      _id: { $ne: product._id },
      $or: [{ season: product.season }, { category: product.category }],
    })
      .sort({ soldCount: -1 })
      .limit(4)
      .lean();

    return NextResponse.json({ product, related });
  } catch (error) {
    console.error("GET /api/products/[id] error:", error);
    const dbErr = getDbErrorResponse(error);
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}

export async function PUT(request, { params }) {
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
      return NextResponse.json({ error: "Invalid product ID." }, { status: 400 });
    }

    const body = await request.json();
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid product data." },
        { status: 400 }
      );
    }

    await connectDB();

    const existing = await Product.findById(id);
    if (!existing) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    let slug = existing.slug;
    if (existing.name !== parsed.data.name) {
      const baseSlug = slugify(parsed.data.name);
      slug = baseSlug;
      let suffix = 1;
      while (await Product.exists({ slug, _id: { $ne: id } })) {
        slug = `${baseSlug}-${suffix++}`;
      }
    }

    const syncedData = syncProductSummaryFields(parsed.data);
    const product = await Product.findByIdAndUpdate(
      id,
      { $set: { ...syncedData, slug } },
      { returnDocument: "after", runValidators: true }
    );

    return NextResponse.json({ product });
  } catch (error) {
    console.error("PUT /api/products/[id] error:", error);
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
      return NextResponse.json({ error: "Invalid product ID." }, { status: 400 });
    }

    const body = await request.json();
    const parsed = quickSaleUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid sale settings." },
        { status: 400 }
      );
    }

    await connectDB();
    const existing = await Product.findById(id);
    if (!existing) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    const { isOnSale, salePrice, saleStartDate, saleEndDate } = parsed.data;
    const structured = isStructuredSizesProduct(existing);

    if (isOnSale) {
      if (structured) {
        const variants = normalizeProductSizes(existing);
        const hasValidVariantSale = variants.some(
          (v) => v.salePrice !== null && v.salePrice >= 0 && v.salePrice < v.price
        );
        if (!hasValidVariantSale) {
          return NextResponse.json(
            {
              error:
                "Set a sale price for at least one size before enabling sale.",
            },
            { status: 400 }
          );
        }
      } else {
        const nextSalePrice =
          salePrice !== undefined ? salePrice : existing.salePrice;
        if (nextSalePrice === null || nextSalePrice === undefined) {
          return NextResponse.json(
            { error: "Set a sale price before enabling sale." },
            { status: 400 }
          );
        }
        if (nextSalePrice < 0 || nextSalePrice >= existing.price) {
          return NextResponse.json(
            { error: "Sale price must be lower than the original price." },
            { status: 400 }
          );
        }
        existing.salePrice = nextSalePrice;
      }
    } else if (!structured && salePrice !== undefined) {
      existing.salePrice = salePrice;
    }

    if (
      saleStartDate &&
      saleEndDate &&
      new Date(saleEndDate).getTime() < new Date(saleStartDate).getTime()
    ) {
      return NextResponse.json(
        { error: "Sale end date must be after start date." },
        { status: 400 }
      );
    }

    existing.isOnSale = isOnSale;
    if (body.saleStartDate !== undefined) existing.saleStartDate = saleStartDate;
    if (body.saleEndDate !== undefined) existing.saleEndDate = saleEndDate;

    await existing.save();
    return NextResponse.json({ product: existing });
  } catch (error) {
    console.error("PATCH /api/products/[id] error:", error);
    const dbErr = getDbErrorResponse(error);
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}

export async function DELETE(_request, { params }) {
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
      return NextResponse.json({ error: "Invalid product ID." }, { status: 400 });
    }

    await connectDB();
    const deleted = await Product.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: "Product deleted." });
  } catch (error) {
    console.error("DELETE /api/products/[id] error:", error);
    const dbErr = getDbErrorResponse(error);
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}
