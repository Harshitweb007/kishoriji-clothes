import { NextResponse } from "next/server";
import { connectDB, getDbErrorResponse } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { slugify } from "@/lib/format";
import { categorySchema } from "@/lib/validators";
import { normalizeImageUrl } from "@/lib/image-utils";
import Category from "@/models/Category";
import Product from "@/models/Product";

export async function GET() {
  try {
    await connectDB();

    const [categories, productCounts] = await Promise.all([
      Category.find().sort({ name: 1 }).lean(),
      Product.aggregate([{ $group: { _id: "$category", count: { $sum: 1 } } }]),
    ]);

    const countMap = new Map(productCounts.map((c) => [c._id, c.count]));
    const enriched = categories.map((cat) => ({
      ...cat,
      productCount: countMap.get(cat.name) || 0,
    }));

    return NextResponse.json({ categories: enriched });
  } catch (error) {
    console.error("GET /api/categories error:", error);
    const dbErr = getDbErrorResponse(error);
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdmin();
    if (auth.error) {
      return NextResponse.json(
        { error: auth.error.message },
        { status: auth.error.status }
      );
    }

    const body = await request.json();
    const parsed = categorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid category data." },
        { status: 400 }
      );
    }

    const rawImage = (parsed.data.image || "").trim();
    let normalizedImage = "";
    if (rawImage) {
      const converted = normalizeImageUrl(rawImage);
      if (!converted) {
        return NextResponse.json(
          { error: "Please enter a valid image URL or Google Drive sharing link." },
          { status: 400 }
        );
      }
      normalizedImage = converted;
    }

    await connectDB();
    const slug = slugify(parsed.data.name);

    const existing = await Category.findOne({ $or: [{ slug }, { name: parsed.data.name }] });
    if (existing) {
      return NextResponse.json(
        { error: "This category already exists." },
        { status: 409 }
      );
    }

    const category = await Category.create({
      ...parsed.data,
      image: normalizedImage,
      slug,
    });

    return NextResponse.json({ category }, { status: 201 });
  } catch (error) {
    console.error("POST /api/categories error:", error);
    const dbErr = getDbErrorResponse(error);
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}
