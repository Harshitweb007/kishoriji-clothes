export const SITE_CONFIG = {
  name: "Kishori Ji",
  tagline: "Crochet by Siya",
  description:
    "Handcrafted crochet clothing, seasonal essentials, and timeless designs made with love by Kishori Ji — Crochet by Siya.",
  currency: "INR",
  currencySymbol: "₹",
  freeShippingThreshold: 1499,
  standardDeliveryCharge: 99,
  supportEmail: "kishorijicrochett@gmail.com",
  supportPhone: "+91 89583 37020",
  supportHours: "Mon–Sat, 10 AM – 7 PM IST",
  address: "Girraj Colony, Bathain Gate, Kosi Kalan, Mathura",
};

// Strictly 4 main navigation sections
export const MAIN_NAV = [
  { label: "Shop All", href: "/products", key: "shop-all" },
  { label: "Winter", href: "/products?season=winter", key: "winter" },
  { label: "Summer", href: "/products?season=summer", key: "summer" },
  { label: "Contact", href: "/contact", key: "contact" },
];

export const CATEGORIES = [
  { name: "T-Shirts", slug: "t-shirts" },
  { name: "Shirts", slug: "shirts" },
  { name: "Jeans", slug: "jeans" },
  { name: "Hoodies", slug: "hoodies" },
  { name: "Jackets", slug: "jackets" },
  { name: "Sweaters", slug: "sweaters" },
  { name: "Shorts", slug: "shorts" },
  { name: "Men's Clothing", slug: "mens-clothing" },
  { name: "Women's Clothing", slug: "womens-clothing" },
];

export const SEASONS = [
  { value: "all", label: "All Season" },
  { value: "winter", label: "Winter" },
  { value: "summer", label: "Summer" },
];

export const PRODUCT_SIZES = [
  "0",
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "11",
  "12",
  "13",
  "14",
  "15",
  "16",
  "17",
  "18",
];

export const PRICE_RANGES = [
  { label: "All Prices", min: "", max: "" },
  { label: "Under ₹200", min: "", max: "200" },
  { label: "₹200 – ₹400", min: "200", max: "400" },
  { label: "₹400 – ₹600", min: "400", max: "600" },
  { label: "₹600 – ₹800", min: "600", max: "800" },
  { label: "Above ₹800", min: "800", max: "" },
];

export const ORDER_TRACKING_STEPS = [
  "Order Received",
  "Order Confirmed",
  "Dispatched",
  "Out for Delivery",
  "Delivered",
];

export const ORDER_STATUSES = [
  ...ORDER_TRACKING_STEPS,
  "Cancelled",
  "Returned",
];

export const PAYMENT_STATUSES = ["Pending", "Paid", "Failed", "Refunded"];

export const CONTACT_STATUSES = ["New", "In Progress", "Resolved"];
