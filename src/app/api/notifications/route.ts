import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse || !user) return errorResponse;

  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { recipientId: user.id },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        id: true,
        type: true,
        title: true,
        message: true,
        link: true,
        entityType: true,
        entityId: true,
        isRead: true,
        readAt: true,
        createdAt: true,
      },
    }),
    prisma.notification.count({
      where: {
        recipientId: user.id,
        isRead: false,
      },
    }),
  ]);

  return NextResponse.json({ notifications, unreadCount });
}

export async function PATCH() {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse || !user) return errorResponse;

  const result = await prisma.notification.updateMany({
    where: {
      recipientId: user.id,
      isRead: false,
    },
    data: {
      isRead: true,
      readAt: new Date(),
    },
  });

  return NextResponse.json({
    updatedCount: result.count,
    message: "Semua notifikasi ditandai sudah dibaca.",
  });
}
