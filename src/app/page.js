import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Snowflake, Sun, Tag } from "lucide-react";
import { connectDB } from "@/lib/db";
import { isProductSaleActive, serializeDoc } from "@/lib/format";
import Product from "@/models/Product";
import Category from "@/models/Category";
import ProductCard from "@/components/products/ProductCard";
import ProductImage from "@/components/ui/ProductImage";

export const dynamic = "force-dynamic";

async function getHomeData() {
  try {
    await connectDB();
    const [allProducts, categories] = await Promise.all([
      Product.find().sort({ createdAt: -1 }).lean(),
      Category.find().sort({ name: 1 }).lean(),
    ]);
    const now = new Date();

    const saleProducts = allProducts
      .filter((p) => isProductSaleActive(p, now))
      .slice(0, 4);

    const winterProducts = allProducts
      .filter(
        (p) =>
          p.season === "winter" ||
          /jacket|hoodie|sweater|coat/i.test(p.category || "")
      )
      .slice(0, 4);

    const summerProducts = allProducts
      .filter(
        (p) =>
          p.season === "summer" ||
          /t-shirt|shirt|short|linen/i.test(p.category || "")
      )
      .slice(0, 4);

    const featuredProducts = allProducts
      .filter((p) => p.isFeatured)
      .slice(0, 4);

    return {
      dbReady: true,
      dbErrorKind: null,
      categories: serializeDoc(categories),
      saleProducts: serializeDoc(saleProducts),
      winterProducts: serializeDoc(winterProducts),
      summerProducts: serializeDoc(summerProducts),
      featuredProducts: serializeDoc(featuredProducts),
    };
  } catch (error) {
    console.error("HomePage getHomeData DB error:", error?.name, error?.code, error?.message);
    return {
      dbReady: false,
      dbErrorKind: error?.code === "MONGO_NOT_CONFIGURED" ? "missing" : "connect",
      categories: [],
      saleProducts: [],
      winterProducts: [],
      summerProducts: [],
      featuredProducts: [],
    };
  }
}

function SectionHeader({ title, subtitle, href, linkLabel = "View All", badge }) {
  return (
    <div className="flex items-end justify-between gap-2.5">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <h2 className="truncate text-[17px] font-semibold tracking-tight text-foreground sm:text-2xl">
            {title}
          </h2>
          {badge}
        </div>
        {subtitle && (
          <p className="mt-0.5 hidden text-sm text-muted sm:block">{subtitle}</p>
        )}
      </div>
      {href && (
        <Link
          href={href}
          className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full border border-border bg-white px-3 py-1 text-xs font-medium text-foreground active:bg-neutral-100 sm:border-0 sm:bg-transparent sm:px-0 sm:text-sm sm:hover:underline"
        >
          {linkLabel}
          <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        </Link>
      )}
    </div>
  );
}

export default async function HomePage() {
  const {
    dbReady,
    dbErrorKind,
    categories,
    saleProducts,
    winterProducts,
    summerProducts,
    featuredProducts,
  } = await getHomeData();

  return (
    <main className="w-full overflow-x-hidden">
      {/* Compact Full-Width Mobile-First Hero Banner */}
      <section className="relative w-full overflow-hidden bg-[#f6e7cb]">
        <Image
          src="/images/hero-radha-krishna-blue.jpg"
          alt="Kishori Ji and Kanha Ji in royal blue floral setting"
          fill
          priority
          sizes="100vw"
          className="object-cover object-[70%_48%] sm:object-[68%_50%]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#f6e7cb]/95 via-[#f6e7cb]/50 to-transparent sm:bg-gradient-to-r sm:from-[#f6e7cb]/85 sm:via-[#f6e7cb]/25 sm:to-transparent" />

        <div className="relative z-10 mx-auto max-w-7xl">
          <div className="flex min-h-[300px] flex-col justify-end px-3.5 pb-5 pt-20 sm:min-h-[440px] sm:max-w-xl sm:justify-center sm:px-6 sm:py-16 lg:min-h-[540px] lg:px-8">
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#d8b467]/60 bg-[#c25573] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-xs sm:px-3 sm:py-1 sm:text-[11px]">
                <Tag className="h-3 w-3" />
                Season Sale Live
              </span>
              <h1 className="mt-2 text-[24px] font-semibold leading-[1.15] tracking-tight text-primary sm:mt-3.5 sm:text-5xl">
                Clean essentials for every season.
              </h1>
              <p className="mt-1.5 max-w-md text-[13px] leading-snug text-[#273858] sm:mt-3 sm:text-base sm:leading-relaxed">
                Everyday winter layers &amp; breathable summer styles crafted for
                comfort.
              </p>
              <div className="mt-3.5 grid grid-cols-2 gap-2 sm:mt-6 sm:flex sm:flex-wrap sm:gap-3">
                <Link
                  href="/products?season=winter"
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-primary px-3 text-[13px] font-semibold text-white shadow-sm active:scale-[0.98] hover:bg-primary-hover sm:min-h-12 sm:px-6 sm:text-sm"
                >
                  <Snowflake className="h-4 w-4 shrink-0" />
                  Winter
                </Link>
                <Link
                  href="/products?season=summer"
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-[#cbb384] bg-[#fffdf9]/95 px-3 text-[13px] font-semibold text-primary shadow-xs active:scale-[0.98] hover:bg-white sm:min-h-12 sm:px-6 sm:text-sm"
                >
                  <Sun className="h-4 w-4 shrink-0 text-[#b8892b]" />
                  Summer
                </Link>
              </div>
            </div>
        </div>
      </section>

      {!dbReady && (
        <div className="mx-auto mt-4 max-w-7xl px-3 sm:px-6 lg:px-8">
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 sm:text-sm">
            {dbErrorKind === "missing" ? (
              <>
                Database is not configured yet. Add <code>MONGODB_URI</code> to
                your environment variables and redeploy.
              </>
            ) : (
              <>
                Temporarily unable to connect to MongoDB. Check MongoDB Atlas{" "}
                <strong>Network Access (allow 0.0.0.0/0)</strong> and open{" "}
                <code>/api/health</code> for details.
              </>
            )}
          </div>
        </div>
      )}

      {/* Horizontal Category Stories Strip (instant mobile discovery) */}
      {categories.length > 0 && (
        <section className="border-b border-border bg-[#fffdf9]/90 py-3.5 sm:py-5">
          <div className="no-scrollbar mx-auto flex max-w-7xl gap-3 overflow-x-auto px-3 snap-x snap-mandatory sm:gap-5 sm:px-6 lg:justify-center lg:px-8">
            <Link
              href="/products?sale=true"
              className="flex w-[64px] shrink-0 snap-start flex-col items-center gap-1 text-center active:opacity-80 sm:w-[76px]"
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#d8b467]/70 bg-[#c25573] text-white shadow-sm sm:h-16 sm:w-16">
                <Tag className="h-6 w-6" aria-hidden="true" />
              </div>
              <span className="text-[11px] font-semibold text-[#c25573] sm:text-xs">
                Sale
              </span>
            </Link>

            {categories.map((cat) => (
              <Link
                key={cat._id}
                href={`/products?category=${encodeURIComponent(cat.name)}`}
                className="flex w-[64px] shrink-0 snap-start flex-col items-center gap-1 text-center active:opacity-80 sm:w-[76px]"
              >
                <div className="relative h-14 w-14 overflow-hidden rounded-full border border-[#d9c496] bg-[#f4ebd8] p-0.5 sm:h-16 sm:w-16">
                  <div className="relative h-full w-full overflow-hidden rounded-full">
                    {cat.image && (
                      <ProductImage
                        src={cat.image}
                        alt={cat.name}
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    )}
                  </div>
                </div>
                <span className="line-clamp-1 w-full text-[11px] font-medium text-foreground sm:text-xs">
                  {cat.name}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* On Sale Section */}
      {saleProducts.length > 0 && (
        <section className="mx-auto max-w-7xl px-3 py-6 sm:px-6 sm:py-10 lg:px-8">
          <SectionHeader
            title="On Sale Now"
            subtitle="Limited-time markdowns across winter and summer favorites"
            href="/products?sale=true"
            badge={
              <span className="shrink-0 rounded-md bg-red-600 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                SALE
              </span>
            }
          />
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:mt-5 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {saleProducts.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* Winter Collection */}
      {winterProducts.length > 0 && (
        <section className="mx-auto max-w-7xl px-3 pb-6 sm:px-6 sm:pb-10 lg:px-8">
          <SectionHeader
            title="Winter Collection"
            subtitle="Warm hoodies, jackets, sweaters, and structured coats"
            href="/products?season=winter"
          />
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:mt-5 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {winterProducts.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* Summer Collection */}
      {summerProducts.length > 0 && (
        <section className="mx-auto max-w-7xl px-3 pb-6 sm:px-6 sm:pb-10 lg:px-8">
          <SectionHeader
            title="Summer Collection"
            subtitle="Lightweight t-shirts, crisp oxford shirts, and breathable linen"
            href="/products?season=summer"
          />
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:mt-5 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {summerProducts.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* Featured Essentials */}
      {featuredProducts.length > 0 && (
        <section className="mx-auto max-w-7xl px-3 pb-8 sm:px-6 sm:pb-14 lg:px-8">
          <SectionHeader
            title="Featured Essentials"
            subtitle="Popular wardrobe picks across our collection"
            href="/products"
          />
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:mt-5 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {featuredProducts.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
          <div className="mt-6 text-center sm:mt-9">
            <Link
              href="/products"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-7 text-sm font-semibold text-white transition-colors active:scale-[0.98] hover:bg-primary-hover sm:w-auto"
            >
              Shop All Products
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      )}
    </main>
  );
}
