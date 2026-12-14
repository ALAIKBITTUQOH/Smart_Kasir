import { NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword, requireApiAuth, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Password saat ini wajib diisi"),
    newPassword: z.string().min(6, "Password baru minimal 6 karakter"),
    confirmPassword: z.string().min(6, "Konfirmasi password minimal 6 karakter"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Konfirmasi password baru tidak cocok",
    path: ["confirmPassword"],
  });

export async function POST(request: Request) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse || !user) return errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data password tidak valid." },
      { status: 400 }
    );
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { id: true, passwordHash: true },
  });

  if (!dbUser) {
    return NextResponse.json(
      { error: "Akun pengguna tidak ditemukan." },
      { status: 404 }
    );
  }

  const isCurrentValid = await verifyPassword(
    parsed.data.currentPassword,
    dbUser.passwordHash
  );
  if (!isCurrentValid) {
    return NextResponse.json(
      { error: "Password saat ini tidak sesuai." },
      { status: 400 }
    );
  }

  if (parsed.data.currentPassword === parsed.data.newPassword) {
    return NextResponse.json(
      { error: "Password baru harus berbeda dari password saat ini." },
      { status: 400 }
    );
  }

  const nextHash = await hashPassword(parsed.data.newPassword);

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: nextHash },
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: "PASSWORD_CHANGED",
      entityType: "USER",
      entityId: user.id,
    },
  });

  return NextResponse.json({
    message: "Password berhasil diperbarui.",
  });
}
