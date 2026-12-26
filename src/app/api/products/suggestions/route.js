import { NextResponse } from "next/server";
import { connectDB, getDbErrorResponse } from "@/lib/db";
import { escapeRegex } from "@/lib/format";
import Product from "@/models/Product";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim();

    if (q.length < 1) {
      return NextResponse.json({ suggestions: [], categories: [], brands: [] });
    }

    await connectDB();

    const regex = new RegExp(escapeRegex(q), "i");

    const [suggestions, categories, brands] = await Promise.all([
      Product.find({
        $or: [
          { name: regex },
          { category: regex },
          { brand: regex },
          { tags: regex },
        ],
      })
        .select("name slug category brand price isOnSale salePrice saleStartDate saleEndDate sizes images stock")
        .sort({ soldCount: -1 })
        .limit(6)
        .lean(),
      Product.distinct("category", { category: regex }),
      Product.distinct("brand", { brand: regex }),
    ]);

    return NextResponse.json({
      suggestions,
      categories: categories.slice(0, 4),
      brands: brands.slice(0, 4),
    });
  } catch (error) {
    console.error("GET /api/products/suggestions error:", error);
    const dbErr = getDbErrorResponse(error);
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}
