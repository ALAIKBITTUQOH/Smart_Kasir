import { NextResponse } from "next/server";
import { z } from "zod";
import { attachSessionCookie, requireApiAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { signSessionToken } from "@/lib/session-token";

const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama lengkap minimal 2 karakter")
    .max(100, "Nama lengkap maksimal 100 karakter"),
});

export async function GET() {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse || !user) return errorResponse;

  const profile = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      id: true,
      name: true,
      username: true,
      role: true,
      status: true,
      isActive: true,
      createdAt: true,
    },
  });

  if (!profile) {
    return NextResponse.json(
      { error: "Profil pengguna tidak ditemukan." },
      { status: 404 }
    );
  }

  return NextResponse.json({ user: profile });
}

export async function PATCH(request: Request) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse || !user) return errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data profil tidak valid." },
      { status: 400 }
    );
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { name: parsed.data.name },
    select: {
      id: true,
      name: true,
      username: true,
      role: true,
      status: true,
      isActive: true,
      createdAt: true,
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: "PROFILE_UPDATED",
      entityType: "USER",
      entityId: user.id,
      oldValues: { name: user.name },
      newValues: { name: updated.name },
    },
  });

  const token = await signSessionToken({
    userId: updated.id,
    username: updated.username,
    name: updated.name,
    role: updated.role,
  });

  const response = NextResponse.json({
    user: updated,
    message: "Profil berhasil diperbarui.",
  });
  return attachSessionCookie(response, token);
}
