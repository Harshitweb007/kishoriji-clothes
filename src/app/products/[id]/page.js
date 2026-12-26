import { notFound } from "next/navigation";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { serializeDoc } from "@/lib/format";
import Product from "@/models/Product";
import ProductDetailsClient from "@/components/products/ProductDetailsClient";

export const dynamic = "force-dynamic";

async function getProduct(id) {
  await connectDB();
  const query = mongoose.Types.ObjectId.isValid(id)
    ? { _id: id }
    : { slug: String(id).toLowerCase() };

  const product = await Product.findOne(query).lean();
  if (!product) return null;

  const related = await Product.find({
    _id: { $ne: product._id },
    $or: [{ season: product.season }, { category: product.category }],
  })
    .sort({ soldCount: -1 })
    .limit(4)
    .lean();

  return {
    product: serializeDoc(product),
    related: serializeDoc(related),
  };
}

export async function generateMetadata({ params }) {
  try {
    const { id } = await params;
    const data = await getProduct(id);
    if (!data) return { title: "Product Not Found" };
    return {
      title: data.product.name,
      description: data.product.description.slice(0, 155),
    };
  } catch {
    return { title: "Product Details" };
  }
}

export default async function ProductDetailsPage({ params }) {
  const { id } = await params;
  let data = null;
  try {
    data = await getProduct(id);
  } catch {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-sm text-muted">
          Database is currently unavailable. Please ensure MongoDB is running.
        </p>
      </main>
    );
  }

  if (!data) {
    notFound();
  }

  return (
    <main>
      <ProductDetailsClient product={data.product} related={data.related} />
    </main>
  );
}
