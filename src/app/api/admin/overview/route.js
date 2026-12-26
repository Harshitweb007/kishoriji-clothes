import { NextResponse } from "next/server";
import { connectDB, getDbErrorResponse } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getProductPriceSummary } from "@/lib/format";
import { serializeOrder } from "@/lib/order-tracking";
import Product from "@/models/Product";
import Order from "@/models/Order";
import User from "@/models/User";
import ContactMessage from "@/models/ContactMessage";

export async function GET() {
  try {
    const auth = await requireAdmin();
    if (auth.error) {
      return NextResponse.json(
        { error: auth.error.message },
        { status: auth.error.status }
      );
    }

    await connectDB();

    const [
      allProducts,
      totalCustomers,
      orderStats,
      recentOrders,
      totalQueries,
      newQueriesCount,
    ] = await Promise.all([
      Product.find()
        .select("name stock category images price isOnSale salePrice saleStartDate saleEndDate sizes")
        .lean(),
      User.countDocuments({ role: "user" }),
      Order.aggregate([
        {
          $group: {
            _id: null,
            totalOrders: { $sum: 1 },
            pendingOrders: {
              $sum: {
                $cond: [{ $in: ["$orderStatus", ["Pending", "Order Received"]] }, 1, 0],
              },
            },
            revenue: {
              $sum: {
                $cond: [
                  { $not: [{ $in: ["$orderStatus", ["Cancelled", "Returned"]] }] },
                  "$totalAmount",
                  0,
                ],
              },
            },
          },
        },
      ]),
      Order.find()
        .sort({ createdAt: -1 })
        .limit(30)
        .populate("user", "name email phone")
        .populate("trackingHistory.updatedBy", "name email role")
        .lean(),
      ContactMessage.countDocuments(),
      ContactMessage.countDocuments({
        $or: [{ status: "New" }, { status: { $exists: false } }, { status: null }],
      }),
    ]);

    const now = new Date();
    let onSaleCount = 0;
    const lowStockProducts = [];

    for (const p of allProducts) {
      const summary = getProductPriceSummary(p, now);
      if (summary.anyOnSale) onSaleCount += 1;
      if (summary.totalStock <= 10) {
        lowStockProducts.push({
          _id: p._id,
          name: p.name,
          stock: summary.totalStock,
          category: p.category,
          images: p.images,
        });
      }
    }

    lowStockProducts.sort((a, b) => a.stock - b.stock);

    const stats = orderStats[0] || {
      totalOrders: 0,
      pendingOrders: 0,
      revenue: 0,
    };

    return NextResponse.json({
      stats: {
        totalProducts: allProducts.length,
        onSaleCount,
        totalCustomers,
        totalOrders: stats.totalOrders,
        pendingOrders: stats.pendingOrders,
        revenue: stats.revenue,
        totalQueries,
        newQueriesCount,
      },
      lowStockProducts: lowStockProducts.slice(0, 30),
      recentOrders: recentOrders.map(serializeOrder),
    });
  } catch (error) {
    console.error("GET /api/admin/overview error:", error);
    const dbErr = getDbErrorResponse(error);
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}
