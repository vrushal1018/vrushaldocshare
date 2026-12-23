import { NextRequest, NextResponse } from "next/server";
import path from "path";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";
import { convertBuffer, convertRawText, slugify } from "@/lib/converter";
import { requireUser } from "@/lib/supabase/server";

const ALLOWED_EXTS = new Set([
  ".md", ".markdown", ".txt", ".docx", ".pdf", ".csv", ".json", ".html", ".htm",
  ".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg",
]);

export async function GET() {
  try {
    const { errorResponse } = await requireUser();
    if (errorResponse) return errorResponse;
    await ensureSeeded();
    const docs = await prisma.document.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        slug: true,
        title: true,
        reason: true,
        thankYou: true,
        originalName: true,
        fileType: true,
        mimeType: true,
        fileSize: true,
        wordCount: true,
        readingTime: true,
        views: true,
        createdAt: true,
        updatedAt: true,
        questions: { select: { status: true } },
      },
    });

    const payload = docs.map(({ questions, ...rest }) => ({
      ...rest,
      questionCount: questions.length,
      pendingQuestionCount: questions.filter((q) => q.status === "pending").length,
    }));

    return NextResponse.json(payload);
  } catch (err) {
    console.error("GET /api/documents error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load documents." },
      { status: 500 }
    );
  }
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const { errorResponse } = await requireUser();
    if (errorResponse) return errorResponse;
    await ensureSeeded();
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const rawText = String(formData.get("rawText") || "").trim();
    const rawFormat = formData.get("rawFormat") === "text" ? "text" : "markdown";
    const titleInput = String(formData.get("title") || "").trim();
    const reason = String(formData.get("reason") || "").trim();
    const thankYouInput = String(formData.get("thankYou") || "").trim();

    if ((!file || file.size === 0) && !rawText) {
      return NextResponse.json(
        { error: "Please upload a document file or paste document content." },
        { status: 400 }
      );
    }

    const profile = await prisma.profile.findUnique({ where: { id: "default" } });
    let originalName = rawFormat === "markdown" ? "pasted-note.md" : "pasted-note.txt";
    let mimeType = rawFormat === "markdown" ? "text/markdown" : "text/plain";
    let fileSize = 0;
    let storedFilename: string | null = null;
    let fileData: Buffer | null = null;
    let converted;

    if (file && file.size > 0) {
      if (file.size > 4.5 * 1024 * 1024) {
        return NextResponse.json(
          { error: "File exceeds 4.5 MB limit for serverless uploads." },
          { status: 400 }
        );
      }
      originalName = file.name || "document.txt";
      mimeType = file.type || "application/octet-stream";
      fileSize = file.size;
      const ext = path.extname(originalName).toLowerCase();
      if (!ALLOWED_EXTS.has(ext) && !mimeType.startsWith("image/") && !mimeType.startsWith("text/")) {
        return NextResponse.json(
          { error: `Unsupported file type "${ext || mimeType}". Supported: MD, TXT, DOCX, PDF, CSV, JSON, HTML, Images.` },
          { status: 400 }
        );
      }

      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);

      const safeExt = ext.replace(/[^a-z0-9.]/g, "");
      storedFilename = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${safeExt}`;
      fileData = buffer;

      converted = await convertBuffer({ buffer, originalName, mimeType, storedFilename });
    } else {
      fileSize = Buffer.byteLength(rawText, "utf8");
      converted = await convertRawText({ text: rawText, format: rawFormat });
    }

    const fallbackTitle = path
      .basename(originalName, path.extname(originalName))
      .replace(/[-_]+/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());

    const title = titleInput || fallbackTitle || "Untitled Document";
    const doc = await prisma.document.create({
      data: {
        slug: slugify(title),
        title,
        reason,
        thankYou:
          thankYouInput ||
          profile?.defaultThankYou ||
          "Thank you for taking out time to read this.",
        originalName,
        fileType: converted.fileType,
        mimeType,
        fileSize,
        storedFilename,
        fileData,
        htmlContent: converted.htmlContent,
        tocJson: JSON.stringify(converted.toc),
        wordCount: converted.wordCount,
        readingTime: converted.readingTime,
      },
      select: {
        id: true,
        slug: true,
        title: true,
        reason: true,
        thankYou: true,
        originalName: true,
        fileType: true,
        mimeType: true,
        fileSize: true,
        storedFilename: true,
        wordCount: true,
        readingTime: true,
        views: true,
        createdAt: true,
      },
    });

    return NextResponse.json(doc, { status: 201 });
  } catch (err) {
    console.error("Upload error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to process document." },
      { status: 500 }
    );
  }
}

