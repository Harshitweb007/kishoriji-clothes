import mongoose from "mongoose";

const colorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    hex: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
      maxlength: 140,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      required: [true, "Description is required"],
      trim: true,
      maxlength: 3000,
    },
    // Base/starting price (kept in sync with lowest size price for backward compatibility)
    price: {
      type: Number,
      required: [true, "Original price is required"],
      min: [0, "Price cannot be negative"],
    },
    isOnSale: {
      type: Boolean,
      default: false,
      index: true,
    },
    salePrice: {
      type: Number,
      default: null,
      min: [0, "Sale price cannot be negative"],
    },
    saleStartDate: {
      type: Date,
      default: null,
    },
    saleEndDate: {
      type: Date,
      default: null,
    },
    season: {
      type: String,
      enum: ["summer", "winter", "all"],
      default: "all",
      index: true,
    },
    category: {
      type: String,
      required: [true, "Category is required"],
      trim: true,
      index: true,
    },
    gender: {
      type: String,
      enum: ["men", "women", "unisex"],
      default: "unisex",
      index: true,
    },
    brand: {
      type: String,
      required: [true, "Brand is required"],
      trim: true,
      index: true,
    },
    tags: {
      type: [String],
      default: [],
    },
    images: {
      type: [String],
      required: [true, "At least one image is required"],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: "At least one product image is required",
      },
    },
    /**
     * Supports structured size-based pricing objects:
     *   { size: "S", price: 799, salePrice: 599, stock: 10 }
     * Mixed type ensures legacy products with string arrays (["S", "M"])
     * continue loading and saving without breaking Mongoose validation.
     */
    sizes: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    colors: {
      type: [colorSchema],
      default: [{ name: "Black", hex: "#111827" }],
    },
    // Total stock (kept in sync with sum of size stocks when sizes are structured)
    stock: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    soldCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    isFeatured: {
      type: Boolean,
      default: false,
      index: true,
    },
    isNewArrival: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

productSchema.index(
  {
    name: "text",
    description: "text",
    category: "text",
    brand: "text",
    tags: "text",
  },
  {
    weights: {
      name: 10,
      brand: 6,
      category: 5,
      tags: 4,
      description: 1,
    },
    name: "product_search_text_idx",
  }
);

productSchema.index({ season: 1, isOnSale: 1 });
productSchema.index({ category: 1, price: 1 });
productSchema.index({ soldCount: -1 });
productSchema.index({ createdAt: -1 });

export default mongoose.models.Product ||
  mongoose.model("Product", productSchema);
