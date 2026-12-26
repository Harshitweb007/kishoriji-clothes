import {
  calculateOrderTotals,
  getVariantPricing,
  normalizeProductSizes,
} from "@/lib/format";

export function formatPopulatedCart(cartDoc) {
  if (!cartDoc) {
    return { items: [], itemCount: 0, ...calculateOrderTotals(0) };
  }

  const now = new Date();
  const validItems = [];
  let subtotal = 0;
  let itemCount = 0;

  for (const item of cartDoc.items || []) {
    const product = item.product;
    if (!product || !product._id) continue;

    const variantInfo = getVariantPricing(product, item.selectedSize, now);
    const availableVariants = normalizeProductSizes(product).map((v) => {
      const vp = getVariantPricing(product, v.size, now);
      return {
        size: v.size,
        price: vp.originalPrice,
        effectivePrice: vp.effectivePrice,
        salePrice: vp.salePrice,
        isOnSale: vp.isOnSale,
        discountPercent: vp.discountPercent,
        stock: vp.stock,
      };
    });

    const maxStock = variantInfo.stock;
    const unitPrice = variantInfo.effectivePrice;
    const lineTotal = unitPrice * item.quantity;

    subtotal += lineTotal;
    itemCount += item.quantity;

    validItems.push({
      _id: item._id.toString(),
      productId: product._id.toString(),
      slug: product.slug,
      name: product.name,
      brand: product.brand,
      image: product.images?.[0] || "",
      price: variantInfo.originalPrice,
      isOnSale: variantInfo.isOnSale,
      salePrice: variantInfo.salePrice,
      discountPercent: variantInfo.discountPercent,
      unitPrice,
      lineTotal,
      stock: maxStock,
      availableSizes: availableVariants,
      availableColors: product.colors || [],
      selectedSize: item.selectedSize,
      selectedColor: item.selectedColor,
      quantity: item.quantity,
    });
  }

  return {
    items: validItems,
    itemCount,
    ...calculateOrderTotals(subtotal),
  };
}
