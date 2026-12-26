import { NextResponse } from "next/server";
import { connectDB, getDbErrorResponse } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { escapeRegex } from "@/lib/format";
import { contactSchema } from "@/lib/validators";
import ContactMessage from "@/models/ContactMessage";

export async function POST(request) {
  try {
    const body = await request.json();
    const parsed = contactSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid contact form input." },
        { status: 400 }
      );
    }

    await connectDB();
    const saved = await ContactMessage.create({
      ...parsed.data,
      status: "New",
    });

    return NextResponse.json(
      {
        success: true,
        id: saved._id.toString(),
        message: "Thank you for reaching out! We will reply within 24 hours.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/contact error:", error);
    const dbErr = getDbErrorResponse(error);
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}

export async function GET(request) {
  try {
    const auth = await requireAdmin();
    if (auth.error) {
      return NextResponse.json(
        { error: auth.error.message },
        { status: auth.error.status }
      );
    }

    await connectDB();

    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim();
    const status = (searchParams.get("status") || "").trim();
    const sort = searchParams.get("sort") === "oldest" ? 1 : -1;

    const conditions = [];

    if (q) {
      const regex = new RegExp(escapeRegex(q), "i");
      conditions.push({
        $or: [{ name: regex }, { email: regex }, { subject: regex }],
      });
    }

    if (status && status !== "all") {
      if (status === "New") {
        // Legacy records saved before status field existed count as "New"
        conditions.push({
          $or: [{ status: "New" }, { status: { $exists: false } }, { status: null }],
        });
      } else {
        conditions.push({ status });
      }
    }

    const filter = conditions.length > 0 ? { $and: conditions } : {};

    const [rawQueries, totalCount, newCount] = await Promise.all([
      ContactMessage.find(filter).sort({ createdAt: sort }).lean(),
      ContactMessage.countDocuments(),
      ContactMessage.countDocuments({
        $or: [{ status: "New" }, { status: { $exists: false } }, { status: null }],
      }),
    ]);

    const queries = rawQueries.map((doc) => ({
      ...doc,
      status: doc.status || "New",
    }));

    return NextResponse.json({
      queries,
      totalCount,
      newCount,
    });
  } catch (error) {
    console.error("GET /api/contact error:", error);
    const dbErr = getDbErrorResponse(error);
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}
