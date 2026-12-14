import { NextResponse } from "next/server";
import { hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { registerSchema } from "@/lib/validators/pos";
import { notifyAdmins } from "@/services/notification.service";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Data pendaftaran tidak valid.",
        },
        { status: 400 }
      );
    }

    const { name, username, password } = parsed.data;

    const existing = await prisma.user.findUnique({
      where: { username },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: "Username sudah terdaftar. Gunakan username lain." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);

    // Pendaftaran mandiri selalu berstatus PENDING dengan role CASHIER
    // dan isActive=false hingga disetujui oleh ADMIN.
    const created = await prisma.user.create({
      data: {
        name,
        username,
        passwordHash,
        role: "CASHIER",
        status: "PENDING",
        isActive: false,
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
        userId: created.id,
        action: "USER_REGISTERED",
        entityType: "USER",
        entityId: created.id,
        newValues: {
          username: created.username,
          role: created.role,
          status: created.status,
        },
      },
    });

    await notifyAdmins({
      type: "USER_PENDING_APPROVAL",
      title: "Pendaftaran Akun Kasir Baru",
      message: `${created.name} (@${created.username}) mendaftar sebagai CASHIER dan menunggu persetujuan Admin.`,
      link: "/users",
      entityType: "USER",
      entityId: created.id,
    });

    return NextResponse.json(
      {
        message:
          "Pendaftaran berhasil. Akun Anda berstatus menunggu persetujuan Admin.",
        user: created,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan server saat proses pendaftaran." },
      { status: 500 }
    );
  }
}
