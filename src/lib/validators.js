import { z } from "zod";
import { CONTACT_STATUSES, ORDER_STATUSES } from "@/lib/constants";

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(80, "Name is too long."),
  email: z.string().trim().email("Please enter a valid email address.").toLowerCase(),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters.")
    .max(128, "Password is too long."),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").toLowerCase(),
  password: z.string().min(1, "Password is required."),
});

const optionalDateField = z.preprocess((v) => {
  if (v === "" || v === null || v === undefined) return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? "INVALID_DATE" : d;
}, z.union([z.date(), z.null()]).optional());

/**
 * Safely parses optional sale price WITHOUT coercing null or "" to 0!
 */
const optionalSalePriceField = z.preprocess((v) => {
  if (v === "" || v === null || v === undefined) return null;
  const num = Number(v);
  if (num === 0) return null;
  return Number.isFinite(num) ? num : NaN;
}, z.union([z.number().positive("Sale price must be greater than 0."), z.null()]).optional());

const sizeVariantInputSchema = z.union([
  z.string().trim().min(1),
  z.object({
    size: z.string().trim().min(1, "Size name is required.").max(20),
    price: z.coerce
      .number()
      .min(0, "Size price cannot be negative.")
      .max(500000),
    salePrice: optionalSalePriceField,
    stock: z.coerce
      .number()
      .int("Stock must be a whole number.")
      .min(0, "Size stock cannot be negative.")
      .max(100000),
  }),
]);

export const productSchema = z
  .object({
    name: z.string().trim().min(2, "Product name is required.").max(140),
    description: z
      .string()
      .trim()
      .min(10, "Description must be at least 10 characters.")
      .max(3000),
    price: z.coerce
      .number()
      .min(0, "Original price cannot be negative.")
      .max(500000),
    isOnSale: z.boolean().optional().default(false),
    salePrice: optionalSalePriceField,
    saleStartDate: optionalDateField,
    saleEndDate: optionalDateField,
    season: z.enum(["summer", "winter", "all"]).optional().default("all"),
    category: z.string().trim().min(2, "Category is required.").max(60),
    gender: z.enum(["men", "women", "unisex"]).default("unisex"),
    brand: z.string().trim().min(2, "Brand is required.").max(80),
    tags: z.array(z.string().trim().min(1)).optional().default([]),
    images: z
      .array(
        z
          .string()
          .trim()
          .min(1, "Image URL cannot be empty.")
          .refine((val) => {
            if (val.startsWith("/") && !val.startsWith("//")) return true;
            try {
              const u = new URL(val);
              return u.protocol === "https:" || u.protocol === "http:";
            } catch {
              return false;
            }
          }, "Enter a valid image URL (HTTPS, HTTP, Google Drive share link, or /images/... path).")
      )
      .min(1, "At least one product image URL is required."),
    sizes: z
      .array(sizeVariantInputSchema)
      .min(1, "Configure at least one size."),
    colors: z
      .array(
        z.object({
          name: z.string().trim().min(1),
          hex: z
            .string()
            .trim()
            .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Invalid hex color."),
        })
      )
      .min(1, "Add at least one color option."),
    stock: z.coerce
      .number()
      .int()
      .min(0, "Stock cannot be negative.")
      .max(100000)
      .optional()
      .default(0),
    isFeatured: z.boolean().optional().default(false),
    isNewArrival: z.boolean().optional().default(false),
  })
  .superRefine((data, ctx) => {
    const hasStructuredSizes =
      data.sizes.length > 0 && typeof data.sizes[0] === "object";

    if (hasStructuredSizes) {
      const seen = new Set();
      data.sizes.forEach((sv, idx) => {
        if (typeof sv !== "object") return;
        const key = sv.size.trim().toLowerCase();
        if (seen.has(key)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Duplicate size "${sv.size}". Each size must be unique.`,
            path: ["sizes", idx, "size"],
          });
        }
        seen.add(key);

        if (sv.price <= 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Price for size ${sv.size} must be greater than 0.`,
            path: ["sizes", idx, "price"],
          });
        }

        if (sv.salePrice !== null && sv.salePrice !== undefined) {
          if (sv.salePrice <= 0) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `Sale price for size ${sv.size} must be greater than 0.`,
              path: ["sizes", idx, "salePrice"],
            });
          } else if (sv.salePrice >= sv.price) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `Sale price for size ${sv.size} must be lower than its original price.`,
              path: ["sizes", idx, "salePrice"],
            });
          }
        }
      });

      if (data.isOnSale) {
        const anySalePrice = data.sizes.some(
          (sv) =>
            typeof sv === "object" &&
            sv.salePrice !== null &&
            sv.salePrice !== undefined &&
            sv.salePrice > 0 &&
            sv.salePrice < sv.price
        );
        if (!anySalePrice && (data.salePrice === null || data.salePrice === undefined)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Enter a sale price for at least one size when sale is enabled.",
            path: ["sizes"],
          });
        }
      }
    } else {
      if (data.price <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Original price must be greater than 0.",
          path: ["price"],
        });
      }

      if (data.isOnSale) {
        if (data.salePrice === null || data.salePrice === undefined) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Enter a sale price when sale is enabled.",
            path: ["salePrice"],
          });
        } else if (data.salePrice <= 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Sale price must be greater than 0.",
            path: ["salePrice"],
          });
        } else if (data.salePrice >= data.price) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Sale price must be lower than the original price.",
            path: ["salePrice"],
          });
        }
      } else if (data.salePrice !== null && data.salePrice !== undefined && data.salePrice >= data.price) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Sale price must be lower than the original price.",
          path: ["salePrice"],
        });
      }
    }

    if (
      data.saleStartDate &&
      data.saleEndDate &&
      new Date(data.saleEndDate).getTime() < new Date(data.saleStartDate).getTime()
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Sale end date must be after the start date.",
        path: ["saleEndDate"],
      });
    }
  });

export const quickSaleUpdateSchema = z.object({
  isOnSale: z.boolean(),
  salePrice: optionalSalePriceField,
  saleStartDate: optionalDateField,
  saleEndDate: optionalDateField,
});

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Category name is required.").max(60),
  description: z.string().trim().max(300).optional().default(""),
  image: z.string().trim().max(500).optional().default(""),
});

export const cartItemSchema = z.object({
  productId: z.string().trim().min(1, "Product ID is required."),
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1.").max(20),
  selectedSize: z.string().trim().min(1, "Please select a size."),
  selectedColor: z.string().trim().min(1, "Please select a color."),
});

export const checkoutSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required.").max(100),
  email: z.string().trim().email("Enter a valid email address.").toLowerCase(),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{10,15}$/, "Enter a valid 10-digit phone number."),
  address: z.string().trim().min(8, "Enter your complete shipping address.").max(300),
  city: z.string().trim().min(2, "City is required.").max(80),
  state: z.string().trim().min(2, "State is required.").max(80),
  pinCode: z
    .string()
    .trim()
    .regex(/^[0-9]{6}$/, "Enter a valid 6-digit PIN code."),
  paymentMethod: z.enum(["COD", "ONLINE"]).default("COD"),
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1),
        quantity: z.coerce.number().int().min(1).max(20),
        selectedSize: z.string().trim().min(1),
        selectedColor: z.string().trim().min(1),
      })
    )
    .optional(),
});

export const orderStatusUpdateSchema = z
  .object({
    orderStatus: z.enum(ORDER_STATUSES).optional(),
    message: z.string().trim().max(300, "Message must be 300 characters or fewer.").optional(),
    estimatedDeliveryDate: optionalDateField,
    paymentStatus: z.enum(["Pending", "Paid", "Failed", "Refunded"]).optional(),
  })
  .refine(
    (data) =>
      data.orderStatus !== undefined ||
      data.estimatedDeliveryDate !== undefined ||
      data.paymentStatus !== undefined,
    { message: "Provide a status, estimated delivery date, or payment status to update." }
  );

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(100),
  email: z.string().trim().email("Please enter a valid email address.").toLowerCase(),
  phone: z.string().trim().max(20).optional().default(""),
  subject: z.string().trim().min(3, "Please enter a subject.").max(140),
  message: z
    .string()
    .trim()
    .min(10, "Message must be at least 10 characters.")
    .max(2000),
});

export const contactStatusUpdateSchema = z.object({
  status: z.enum(CONTACT_STATUSES),
});
