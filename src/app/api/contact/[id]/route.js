import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB, getDbErrorResponse } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { contactStatusUpdateSchema } from "@/lib/validators";
import ContactMessage from "@/models/ContactMessage";

export async function GET(_request, { params }) {
  try {
    const auth = await requireAdmin();
    if (auth.error) {
      return NextResponse.json(
        { error: auth.error.message },
        { status: auth.error.status }
      );
    }

    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid query ID." }, { status: 400 });
    }

    await connectDB();
    const doc = await ContactMessage.findById(id).lean();
    if (!doc) {
      return NextResponse.json({ error: "Query not found." }, { status: 404 });
    }

    return NextResponse.json({ query: { ...doc, status: doc.status || "New" } });
  } catch (error) {
    console.error("GET /api/contact/[id] error:", error);
    const dbErr = getDbErrorResponse(error);
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}

export async function PATCH(request, { params }) {
  try {
    const auth = await requireAdmin();
    if (auth.error) {
      return NextResponse.json(
        { error: auth.error.message },
        { status: auth.error.status }
      );
    }

    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid query ID." }, { status: 400 });
    }

    const body = await request.json();
    const parsed = contactStatusUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid status value." },
        { status: 400 }
      );
    }

    await connectDB();
    const updated = await ContactMessage.findByIdAndUpdate(
      id,
      { $set: { status: parsed.data.status } },
      { returnDocument: "after", runValidators: true }
    ).lean();

    if (!updated) {
      return NextResponse.json({ error: "Query not found." }, { status: 404 });
    }

    return NextResponse.json({ query: updated });
  } catch (error) {
    console.error("PATCH /api/contact/[id] error:", error);
    const dbErr = getDbErrorResponse(error);
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}

export async function DELETE(_request, { params }) {
  try {
    const auth = await requireAdmin();
    if (auth.error) {
      return NextResponse.json(
        { error: auth.error.message },
        { status: auth.error.status }
      );
    }

    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid query ID." }, { status: 400 });
    }

    await connectDB();
    const deleted = await ContactMessage.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json({ error: "Query not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: "Query deleted." });
  } catch (error) {
    console.error("DELETE /api/contact/[id] error:", error);
    const dbErr = getDbErrorResponse(error);
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}
