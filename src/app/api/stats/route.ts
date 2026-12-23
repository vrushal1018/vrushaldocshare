import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";
import { requireUser } from "@/lib/supabase/server";

export async function GET() {
  const { errorResponse } = await requireUser();
  if (errorResponse) return errorResponse;
  await ensureSeeded();
  const [totalDocuments, viewsAgg, totalQuestions, pendingQuestions, answeredQuestions] =
    await Promise.all([
      prisma.document.count(),
      prisma.document.aggregate({ _sum: { views: true } }),
      prisma.question.count(),
      prisma.question.count({ where: { status: "pending" } }),
      prisma.question.count({ where: { status: "answered" } }),
    ]);

  return NextResponse.json({
    totalDocuments,
    totalViews: viewsAgg._sum.views || 0,
    totalQuestions,
    pendingQuestions,
    answeredQuestions,
  });
}

