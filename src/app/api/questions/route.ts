import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";
import { requireUser } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireUser();
  if (errorResponse) return errorResponse;
  await ensureSeeded();
  const status = req.nextUrl.searchParams.get("status");
  const documentId = req.nextUrl.searchParams.get("documentId");

  const where: { status?: string; documentId?: string } = {};
  if (status === "pending" || status === "answered") where.status = status;
  if (documentId) where.documentId = documentId;

  const list = await prisma.question.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      document: { select: { title: true, slug: true } },
    },
  });

  return NextResponse.json(
    list.map((q) => ({
      ...q,
      documentTitle: q.document.title,
      documentSlug: q.document.slug,
    }))
  );
}

