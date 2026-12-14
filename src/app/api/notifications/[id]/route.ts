import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const uuidSchema = z.string().uuid("ID notifikasi tidak valid.");

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse || !user) return errorResponse;

  const { id } = await context.params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: "ID notifikasi tidak valid." },
      { status: 400 }
    );
  }

  const existing = await prisma.notification.findFirst({
    where: {
      id: parsedId.data,
      recipientId: user.id,
    },
    select: { id: true, isRead: true },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Notifikasi tidak ditemukan." },
      { status: 404 }
    );
  }

  const updated = await prisma.notification.update({
    where: { id: existing.id },
    data: {
      isRead: true,
      readAt: existing.isRead ? undefined : new Date(),
    },
    select: {
      id: true,
      isRead: true,
      readAt: true,
    },
  });

  return NextResponse.json({ notification: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse || !user) return errorResponse;

  const { id } = await context.params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: "ID notifikasi tidak valid." },
      { status: 400 }
    );
  }

  const deleted = await prisma.notification.deleteMany({
    where: {
      id: parsedId.data,
      recipientId: user.id,
    },
  });

  if (deleted.count === 0) {
    return NextResponse.json(
      { error: "Notifikasi tidak ditemukan." },
      { status: 404 }
    );
  }

  return NextResponse.json({
    deletedId: parsedId.data,
    message: "Notifikasi berhasil dihapus.",
  });
}
