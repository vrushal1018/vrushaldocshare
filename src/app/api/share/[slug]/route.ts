import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  await ensureSeeded();
  const { slug } = await context.params;
  const track = req.nextUrl.searchParams.get("track") === "1";

  const doc = await prisma.document.findUnique({ where: { slug } });
  if (!doc) {
    return NextResponse.json({ error: "Shared document not found" }, { status: 404 });
  }

  let views = doc.views;
  if (track) {
    const updated = await prisma.document.update({
      where: { id: doc.id },
      data: { views: { increment: 1 } },
      select: { views: true },
    });
    views = updated.views;
  }

  const [profile, qa] = await Promise.all([
    prisma.profile.findUnique({ where: { id: "default" } }),
    prisma.question.findMany({
      where: { documentId: doc.id, isPublic: true, status: "answered" },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        askerName: true,
        question: true,
        answer: true,
        createdAt: true,
        answeredAt: true,
      },
    }),
  ]);

  let toc = [];
  try {
    toc = JSON.parse(doc.tocJson || "[]");
  } catch {
    toc = [];
  }

  return NextResponse.json({
    profile: {
      name: profile?.name || "Vrushal Pachupate",
      role: profile?.role || "Full Stack Developer @ Ina Tech FM",
      bio: profile?.bio || "",
      email: profile?.email || "",
      website: profile?.website || "",
      logoUrl: profile?.logoUrl || "/ina-logo.png",
    },
    document: {
      id: doc.id,
      slug: doc.slug,
      title: doc.title,
      reason: doc.reason,
      thankYou: doc.thankYou || profile?.defaultThankYou || "Thank you for taking out time to read this.",
      originalName: doc.originalName,
      fileType: doc.fileType,
      fileSize: doc.fileSize,
      downloadUrl: doc.storedFilename ? `/api/files/${encodeURIComponent(doc.storedFilename)}` : null,
      htmlContent: doc.htmlContent,
      toc,
      wordCount: doc.wordCount,
      readingTime: doc.readingTime,
      views,
      createdAt: doc.createdAt,
    },
    qa,
  });
}

