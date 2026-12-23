import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/supabase/server";

const UPLOADS_DIR = path.join(process.cwd(), "uploads");

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireUser();
  if (errorResponse) return errorResponse;
  const { id } = await context.params;
  const doc = await prisma.document.findUnique({ where: { id } });
  if (!doc) return NextResponse.json({ error: "Document not found" }, { status: 404 });
  return NextResponse.json(doc);
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireUser();
  if (errorResponse) return errorResponse;
  const { id } = await context.params;
  const body = await req.json();
  try {
    const updated = await prisma.document.update({
      where: { id },
      data: {
        title: typeof body.title === "string" && body.title.trim() ? body.title.trim() : undefined,
        reason: typeof body.reason === "string" ? body.reason.trim() : undefined,
        thankYou: typeof body.thankYou === "string" ? body.thankYou.trim() : undefined,
      },
    });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireUser();
  if (errorResponse) return errorResponse;
  const { id } = await context.params;
  try {
    const deleted = await prisma.document.delete({ where: { id } });
    if (deleted.storedFilename) {
      const filePath = path.join(UPLOADS_DIR, path.basename(deleted.storedFilename));
      if (fs.existsSync(filePath)) {
        try { fs.unlinkSync(filePath); } catch { /* ignore */ }
      }
    }
    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }
}

