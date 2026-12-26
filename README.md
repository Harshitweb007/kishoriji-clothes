# Kishori Ji — Crochet by Siya

A mobile-first, full-stack clothing e-commerce platform built with **Next.js (App Router)**, **Tailwind CSS v4**, **MongoDB**, **Mongoose**, **HTTP-only JWT cookie authentication (`jose` + `bcryptjs`)**, **Zod validation**, and **Lucide React**.

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Seed MongoDB (categories, winter/summer products, sales, indexes & accounts)
npm run seed

# 3. Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

To test directly on your phone over local Wi-Fi:

```bash
npm run dev -- -H 0.0.0.0
```

## Seeded Test Accounts

| Role | Email | Password |
| :--- | :--- | :--- |
| **Customer** | `customer@kalaandthread.example` | `User@12345` |
| **Admin** | `admin@kalaandthread.example` | `Admin@12345` |

## Minimal 4-Section Navigation

- **Shop All** (`/products`) — Full clothing catalog with search, On Sale filter, category/size/price/brand filters, and sorting.
- **Winter** (`/products?season=winter`) — Jackets, hoodies, sweaters, and coats.
- **Summer** (`/products?season=summer`) — T-shirts, shirts, shorts, and lightweight clothing.
- **Contact** (`/contact`) — Support details and a validated contact form saved to MongoDB.

Right-side icons: **Search** (full-screen mobile / overlay desktop with debounced suggestions), **Shopping Cart** (with live badge), and **User Account**.

## Sale Tag & Admin Sale Management

- Products schema stores `price`, `isOnSale`, `salePrice`, `saleStartDate`, `saleEndDate`, and `season`.
- Discount percentage is calculated dynamically: `((Original Price - Sale Price) / Original Price) × 100`.
- `SALE` badge appears on the top-left of product images (cards & detail page) only when `isOnSale` is enabled, `salePrice < price`, and the current time falls within optional start/end dates.
- Checkout and Cart always recalculate active sale prices on the server—never trusting client prices.
- Inside `/admin` (**Products & Sales** tab), admins can:
  - Toggle sale ON/OFF quickly for any product.
  - Edit original price, sale price (auto-calculated `% OFF`), and optional schedule start/end dates.
  - Filter products by **All**, **On Sale**, and **Not On Sale**.
  - View live **SALE ACTIVE**, **SCHEDULED**, and **EXPIRED** status badges.
