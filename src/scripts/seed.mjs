import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { SEED_CATEGORIES, SEED_PRODUCTS } from "../lib/sample-data.js";
import User from "../models/User.js";
import Category from "../models/Category.js";
import Product from "../models/Product.js";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function seed() {
  loadEnvLocal();
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("ERROR: MONGODB_URI not found in .env.local");
    process.exit(1);
  }

  console.log("Connecting to MongoDB...");
  await mongoose.connect(uri);
  console.log("Connected.");

  // Seed categories (idempotent upsert)
  for (const cat of SEED_CATEGORIES) {
    await Category.findOneAndUpdate(
      { slug: cat.slug },
      { $set: cat },
      { upsert: true, returnDocument: "after" }
    );
  }
  console.log(`Upserted ${SEED_CATEGORIES.length} categories.`);

  // Seed products (idempotent upsert updating schema fields)
  for (const prod of SEED_PRODUCTS) {
    await Product.findOneAndUpdate(
      { slug: prod.slug },
      { $set: prod, $unset: { discountPrice: "" } },
      { upsert: true, returnDocument: "after" }
    );
  }
  // Ensure text index exists for search
  await Product.syncIndexes();
  console.log(`Ensured ${SEED_PRODUCTS.length} products and synced indexes.`);

  // Seed default admin account (if missing)
  const adminEmail = process.env.SEED_ADMIN_EMAIL || "admin@kalaandthread.example";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "Admin@12345";
  const existingAdmin = await User.findOne({ email: adminEmail });
  if (!existingAdmin) {
    const hashedPassword = await bcrypt.hash(adminPassword, 10);
    await User.create({
      name: "Store Admin",
      email: adminEmail,
      password: hashedPassword,
      role: "admin",
      phone: "+91 98765 43210",
    });
    console.log(`Created admin user: ${adminEmail} / ${adminPassword}`);
  } else {
    console.log(`Admin user already exists: ${adminEmail}`);
  }

  // Seed default demo customer (if missing)
  const demoEmail = "customer@kalaandthread.example";
  const demoPassword = "User@12345";
  const existingDemo = await User.findOne({ email: demoEmail });
  if (!existingDemo) {
    const hashedPassword = await bcrypt.hash(demoPassword, 10);
    await User.create({
      name: "Aarav Sharma",
      email: demoEmail,
      password: hashedPassword,
      role: "user",
      phone: "+91 91234 56789",
    });
    console.log(`Created demo customer: ${demoEmail} / ${demoPassword}`);
  } else {
    console.log(`Demo customer already exists: ${demoEmail}`);
  }

  await mongoose.disconnect();
  console.log("Seed complete!");
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
