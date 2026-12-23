import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/supabase/server";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireUser();
  if (errorResponse) return errorResponse;
  const { id } = await context.params;
  const body = await req.json();
  const answer = String(body.answer || "").trim();
  const isPublic = typeof body.isPublic === "boolean" ? body.isPublic : undefined;

  try {
    const updated = await prisma.question.update({
      where: { id },
      data: {
        answer,
        status: answer ? "answered" : "pending",
        answeredAt: answer ? new Date() : null,
        isPublic,
      },
    });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Question not found" }, { status: 404 });
  }
}

