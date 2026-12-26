import { Suspense } from "react";
import ProductsCatalog from "@/components/products/ProductsCatalog";
import ProductSkeleton from "@/components/products/ProductSkeleton";

export const metadata = {
  title: "Shop All Clothing",
  description:
    "Browse men's and women's clothing, t-shirts, shirts, jeans, hoodies, and jackets with search, filters, and sorting.",
};

export default function ProductsPage() {
  return (
    <main className="min-h-[60vh]">
      <Suspense
        fallback={
          <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
            <ProductSkeleton count={8} />
          </div>
        }
      >
        <ProductsCatalog />
      </Suspense>
    </main>
  );
}
