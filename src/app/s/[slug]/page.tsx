import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";
import ShareViewer from "@/components/ShareViewer";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  await ensureSeeded();
  const { slug } = await params;
  const doc = await prisma.document.findUnique({ where: { slug } });
  const profile = await prisma.profile.findUnique({ where: { id: "default" } });

  if (!doc) {
    return { title: "Document Not Found — DocShare" };
  }
  return {
    title: `${doc.title} — ${profile?.name || "DocShare"}`,
    description: doc.reason || profile?.bio || "Shared document",
  };
}

export default async function SharedDocumentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await ensureSeeded();
  const { slug } = await params;
  const doc = await prisma.document.findUnique({ where: { slug } });

  if (!doc) {
    return (
      <div className="min-h-screen bg-[#f7f5f0] grid place-items-center p-6 text-center">
        <div>
          <h1 className="font-display text-5xl text-stone-900 mb-3">Document not found</h1>
          <p className="text-stone-600 mb-6">
            This shared link may have expired or been removed by the author.
          </p>
          <Link
            href="/"
            className="inline-block px-5 py-2.5 rounded-lg bg-stone-900 text-white text-sm font-semibold hover:bg-blue-700 transition"
          >
            Go to DocShare Studio
          </Link>
        </div>
      </div>
    );
  }

  // Increment view count
  await prisma.document.update({
    where: { id: doc.id },
    data: { views: { increment: 1 } },
  });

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
      },
    }),
  ]);

  let toc: { id: string; text: string; level: number }[] = [];
  try {
    toc = JSON.parse(doc.tocJson || "[]");
  } catch {
    toc = [];
  }

  return (
    <ShareViewer
      profile={{
        name: profile?.name || "Vrushal Pachupate",
        role: profile?.role || "Full Stack Developer @ Ina Tech FM",
        bio: profile?.bio || "",
        email: profile?.email || "",
        website: profile?.website || "",
        logoUrl: profile?.logoUrl || "/ina-logo.png",
      }}
      doc={{
        slug: doc.slug,
        title: doc.title,
        reason: doc.reason,
        thankYou:
          doc.thankYou ||
          profile?.defaultThankYou ||
          "Thank you for taking out time to read this.",
        originalName: doc.originalName,
        fileType: doc.fileType,
        downloadUrl: doc.storedFilename
          ? `/api/files/${encodeURIComponent(doc.storedFilename)}`
          : null,
        htmlContent: doc.htmlContent,
        toc,
        wordCount: doc.wordCount,
        readingTime: doc.readingTime,
        createdAt: doc.createdAt.toISOString(),
      }}
      qa={qa.map((q) => ({ ...q, createdAt: q.createdAt.toISOString() }))}
    />
  );
}

