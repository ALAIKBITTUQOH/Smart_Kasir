import { NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword, requireApiAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const createUserSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter"),
  username: z
    .string()
    .trim()
    .min(3, "Username minimal 3 karakter")
    .regex(/^[a-zA-Z0-9._-]+$/, "Username hanya boleh huruf, angka, titik, garis bawah, atau hubung"),
  password: z.string().min(6, "Password minimal 6 karakter"),
  role: z.enum(["ADMIN", "CASHIER"]),
  adminPin: z
    .string()
    .regex(/^\d{6}$/, "PIN Admin harus 6 digit angka")
    .optional(),
});

export async function GET() {
  const { errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const users = await prisma.user.findMany({
    where: { deletedAt: null },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      username: true,
      role: true,
      status: true,
      isActive: true,
      createdAt: true,
      adminPinHash: false,
      passwordHash: false,
    },
  });

  return NextResponse.json({ users });
}

export async function POST(request: Request) {
  const { user: actor, errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse || !actor) return errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data pengguna tidak valid." },
      { status: 400 }
    );
  }

  const existing = await prisma.user.findUnique({
    where: { username: parsed.data.username },
    select: { id: true },
  });
  if (existing) {
    return NextResponse.json(
      { error: "Username sudah terdaftar." },
      { status: 409 }
    );
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const adminPinHash =
    parsed.data.role === "ADMIN" && parsed.data.adminPin
      ? await hashPassword(parsed.data.adminPin)
      : null;

  const created = await prisma.user.create({
    data: {
      name: parsed.data.name,
      username: parsed.data.username,
      passwordHash,
      adminPinHash,
      role: parsed.data.role,
      status: "ACTIVE",
      isActive: true,
    },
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
      userId: actor.id,
      action: "USER_CREATED",
      entityType: "USER",
      entityId: created.id,
      newValues: { username: created.username, role: created.role },
    },
  });

  return NextResponse.json({ user: created }, { status: 201 });
}
