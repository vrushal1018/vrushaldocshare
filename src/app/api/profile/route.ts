import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSeeded } from "@/lib/seed";
import { requireUser } from "@/lib/supabase/server";

export async function GET() {
  const { errorResponse } = await requireUser();
  if (errorResponse) return errorResponse;
  await ensureSeeded();
  const profile = await prisma.profile.findUnique({ where: { id: "default" } });
  return NextResponse.json(profile);
}

export async function PUT(req: NextRequest) {
  const { errorResponse } = await requireUser();
  if (errorResponse) return errorResponse;
  await ensureSeeded();
  const body = await req.json();
  const updated = await prisma.profile.upsert({
    where: { id: "default" },
    update: {
      name: typeof body.name === "string" ? body.name.trim() : undefined,
      role: typeof body.role === "string" ? body.role.trim() : undefined,
      bio: typeof body.bio === "string" ? body.bio.trim() : undefined,
      email: typeof body.email === "string" ? body.email.trim() : undefined,
      website: typeof body.website === "string" ? body.website.trim() : undefined,
      defaultThankYou:
        typeof body.defaultThankYou === "string"
          ? body.defaultThankYou.trim()
          : undefined,
    },
    create: {
      id: "default",
      name: String(body.name || "Vrushal Pachupate").trim(),
      role: String(body.role || "Full Stack Developer").trim(),
      bio: String(
        body.bio ||
          "I am a full stack developer responsible for building and scaling web/app and automations."
      ).trim(),
      email: String(body.email || "").trim(),
      website: String(body.website || "").trim(),
      defaultThankYou: String(
        body.defaultThankYou || "Thank you for taking out time to read this."
      ).trim(),
    },
  });
  return NextResponse.json(updated);
}

