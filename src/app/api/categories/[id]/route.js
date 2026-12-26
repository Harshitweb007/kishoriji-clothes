import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB, getDbErrorResponse } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { slugify } from "@/lib/format";
import { normalizeImageUrl } from "@/lib/image-utils";
import { categorySchema } from "@/lib/validators";
import Category from "@/models/Category";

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
      return NextResponse.json({ error: "Invalid category ID." }, { status: 400 });
    }

    const body = await request.json();
    const parsed = categorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid category data." },
        { status: 400 }
      );
    }

    const rawImage = (parsed.data.image || "").trim();
    let normalizedImage = "";
    if (rawImage) {
      const converted = normalizeImageUrl(rawImage);
      if (!converted) {
        return NextResponse.json(
          { error: "Please enter a valid image URL or Google Drive sharing link." },
          { status: 400 }
        );
      }
      normalizedImage = converted;
    }

    await connectDB();

    const slug = slugify(parsed.data.name);
    const duplicate = await Category.findOne({
      _id: { $ne: id },
      $or: [{ slug }, { name: parsed.data.name }],
    });
    if (duplicate) {
      return NextResponse.json(
        { error: "Another category with this name already exists." },
        { status: 409 }
      );
    }

    const updated = await Category.findByIdAndUpdate(
      id,
      {
        $set: {
          name: parsed.data.name,
          slug,
          description: parsed.data.description || "",
          image: normalizedImage,
        },
      },
      { returnDocument: "after", runValidators: true }
    );

    if (!updated) {
      return NextResponse.json({ error: "Category not found." }, { status: 404 });
    }

    return NextResponse.json({ category: updated });
  } catch (error) {
    console.error("PATCH /api/categories/[id] error:", error);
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
      return NextResponse.json({ error: "Invalid category ID." }, { status: 400 });
    }

    await connectDB();
    const deleted = await Category.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json({ error: "Category not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/categories/[id] error:", error);
    const dbErr = getDbErrorResponse(error);
    return NextResponse.json({ error: dbErr.message }, { status: dbErr.status });
  }
}
