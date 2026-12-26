import { NextResponse } from "next/server";
import { connectDB, getDbErrorResponse } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { escapeRegex, getProductPriceSummary, isStructuredSizesProduct, slugify } from "@/lib/format";
import { productSchema } from "@/lib/validators";
import Product from "@/models/Product";
import Category from "@/models/Category";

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

export async function GET(request) {
  try {
    await connectDB();

    const now = new Date();
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim();
    const season = (searchParams.get("season") || "").trim().toLowerCase();
    const sale = (searchParams.get("sale") || "").trim().toLowerCase();
    const category = (searchParams.get("category") || "").trim();
    const gender = (searchParams.get("gender") || "").trim();
    const brand = (searchParams.get("brand") || "").trim();
    const size = (searchParams.get("size") || "").trim();
    const minPrice = Number(searchParams.get("minPrice") || 0);
    const maxPrice = Number(searchParams.get("maxPrice") || 0);
    const featured = searchParams.get("featured");
    const newArrival = searchParams.get("newArrival");
    const sort = searchParams.get("sort") || "newest";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(200, Math.max(1, parseInt(searchParams.get("limit") || "12", 10) || 12));

    const conditions = [];

    if (q) {
      const regex = new RegExp(escapeRegex(q), "i");
      conditions.push({
        $or: [
          { name: regex },
          { category: regex },
          { brand: regex },
          { tags: regex },
          { season: regex },
          { description: regex },
        ],
      });
    }

    if (season === "winter") {
      conditions.push({
        $or: [
          { season: "winter" },
          { category: /jacket|hoodie|sweater|coat/i },
        ],
      });
    } else if (season === "summer") {
      conditions.push({
        $or: [
          { season: "summer" },
          { category: /t-shirt|shirt|short|dress|linen/i },
        ],
      });
    }

    if (category && category.toLowerCase() !== "all") {
      const normalized = category.replace(/-/g, " ");
      if (category.toLowerCase() === "mens-clothing" || category.toLowerCase() === "men's clothing") {
        conditions.push({
          $or: [{ category: /men's clothing/i }, { gender: "men" }],
        });
      } else if (category.toLowerCase() === "womens-clothing" || category.toLowerCase() === "women's clothing") {
        conditions.push({
          $or: [{ category: /women's clothing/i }, { gender: "women" }],
        });
      } else {
        conditions.push({
          $or: [
            { category: new RegExp(`^${escapeRegex(category)}$`, "i") },
            { category: new RegExp(`^${escapeRegex(normalized)}$`, "i") },
          ],
        });
      }
    }

    if (gender && ["men", "women", "unisex"].includes(gender.toLowerCase())) {
      conditions.push({ gender: gender.toLowerCase() });
    }

    if (brand && brand.toLowerCase() !== "all") {
      conditions.push({ brand: new RegExp(`^${escapeRegex(brand)}$`, "i") });
    }

    if (size && size.toLowerCase() !== "all") {
      const sizeRegex = new RegExp(`^${escapeRegex(size)}$`, "i");
      // Match both legacy string array (["M"]) AND structured objects ({ size: "M", ... })
      conditions.push({
        $or: [
          { sizes: sizeRegex },
          { sizes: { $elemMatch: { size: sizeRegex } } },
        ],
      });
    }

    if (featured === "true") conditions.push({ isFeatured: true });
    if (newArrival === "true") conditions.push({ isNewArrival: true });
    if (sale === "enabled") conditions.push({ isOnSale: true });

    const filter = conditions.length > 0 ? { $and: conditions } : {};

    const [docs, brands, categoryDocs] = await Promise.all([
      Product.find(filter).sort({ createdAt: -1 }).lean(),
      Product.distinct("brand"),
      Category.find().select("name").lean(),
    ]);

    const mergedCategories = categoryDocs
      .map((c) => String(c?.name || "").trim())
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));

    // Compute accurate dynamic size-based sale/price summaries in JS
    let enriched = docs.map((doc) => {
      const summary = getProductPriceSummary(doc, now);
      return {
        ...doc,
        effectivePrice: summary.minPrice,
        saleActive: summary.anyOnSale,
        priceSummary: summary,
      };
    });

    if (sale === "true" || sale === "active") {
      enriched = enriched.filter((p) => p.saleActive);
    } else if (sale === "false") {
      enriched = enriched.filter((p) => !p.saleActive);
    }

    if (minPrice > 0) {
      enriched = enriched.filter((p) => p.priceSummary.maxPrice >= minPrice);
    }
    if (maxPrice > 0) {
      enriched = enriched.filter((p) => p.priceSummary.minPrice <= maxPrice);
    }

    if (sort === "price_asc") {
      enriched.sort((a, b) => a.effectivePrice - b.effectivePrice);
    } else if (sort === "price_desc") {
      enriched.sort((a, b) => b.effectivePrice - a.effectivePrice);
    } else if (sort === "popular") {
      enriched.sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0));
    }

    const total = enriched.length;
    const skip = (page - 1) * limit;
    const products = enriched.slice(skip, skip + limit);

    return NextResponse.json({
      products,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      facets: {
        brands: brands.filter(Boolean).sort(),
        categories: mergedCategories,
      },
    });
  } catch (error) {
    console.error("GET /api/products error:", error);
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
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Invalid product data.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    await connectDB();

    const baseSlug = slugify(parsed.data.name);
    let slug = baseSlug;
    let suffix = 1;
    while (await Product.exists({ slug })) {
      slug = `${baseSlug}-${suffix++}`;
    }

    const syncedData = syncProductSummaryFields(parsed.data);
    const product = await Product.create({
      ...syncedData,
      slug,
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    console.error("POST /api/products error:", error);
    const dbErr = getDbErrorResponse(error);
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}
