import { NextResponse } from "next/server";
import { connectDB, getDbErrorResponse } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import User from "@/models/User";
import Order from "@/models/Order";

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

    const [users, orderAgg] = await Promise.all([
      User.find()
        .select("name email role phone createdAt")
        .sort({ createdAt: -1 })
        .lean(),
      Order.aggregate([
        {
          $group: {
            _id: "$user",
            orderCount: { $sum: 1 },
            totalSpent: {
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
    ]);

    const orderMap = new Map(
      orderAgg.map((o) => [String(o._id), { orderCount: o.orderCount, totalSpent: o.totalSpent }])
    );

    const customers = users.map((u) => {
      const stats = orderMap.get(u._id.toString()) || { orderCount: 0, totalSpent: 0 };
      return {
        ...u,
        ...stats,
      };
    });

    return NextResponse.json({ customers });
  } catch (error) {
    console.error("GET /api/admin/customers error:", error);
    const dbErr = getDbErrorResponse(error);
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}
