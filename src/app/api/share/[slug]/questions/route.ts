import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const doc = await prisma.document.findUnique({ where: { slug } });
  if (!doc) {
    return NextResponse.json({ error: "Shared document not found" }, { status: 404 });
  }

  const body = await req.json();
  const question = String(body.question || "").trim();
  const askerName = String(body.askerName || "").trim() || "Anonymous Reader";
  const askerEmail = String(body.askerEmail || "").trim();

  if (!question) {
    return NextResponse.json(
      { error: "Please enter your question before submitting." },
      { status: 400 }
    );
  }
  if (question.length > 2000) {
    return NextResponse.json(
      { error: "Question is too long (max 2000 characters)." },
      { status: 400 }
    );
  }

  const saved = await prisma.question.create({
    data: {
      documentId: doc.id,
      askerName,
      askerEmail,
      question,
      status: "pending",
      isPublic: true,
    },
  });

  return NextResponse.json(
    {
      message: "Your question has been received! We will review and answer it soon.",
      question: {
        id: saved.id,
        askerName: saved.askerName,
        question: saved.question,
        createdAt: saved.createdAt,
      },
    },
    { status: 201 }
  );
}

