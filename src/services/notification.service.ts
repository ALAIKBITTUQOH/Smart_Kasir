import type { NotificationType, Prisma, PrismaClient } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

type DbClient = PrismaClient | Prisma.TransactionClient;

export interface CreateNotificationPayload {
  type: NotificationType;
  title: string;
  message: string;
  link?: string | null;
  entityType?: string | null;
  entityId?: string | null;
}

export async function notifyUser(
  recipientId: string,
  payload: CreateNotificationPayload,
  db: DbClient = prisma
) {
  return db.notification.create({
    data: {
      recipientId,
      type: payload.type,
      title: payload.title,
      message: payload.message,
      link: payload.link ?? null,
      entityType: payload.entityType ?? null,
      entityId: payload.entityId ?? null,
    },
  });
}

export async function notifyAdmins(
  payload: CreateNotificationPayload,
  options?: { excludeUserId?: string; db?: DbClient }
) {
  const db = options?.db ?? prisma;
  const admins = await db.user.findMany({
    where: {
      role: "ADMIN",
      status: "ACTIVE",
      isActive: true,
      deletedAt: null,
      ...(options?.excludeUserId ? { id: { not: options.excludeUserId } } : {}),
    },
    select: { id: true },
  });

  if (admins.length === 0) return { count: 0 };

  return db.notification.createMany({
    data: admins.map((admin) => ({
      recipientId: admin.id,
      type: payload.type,
      title: payload.title,
      message: payload.message,
      link: payload.link ?? null,
      entityType: payload.entityType ?? null,
      entityId: payload.entityId ?? null,
    })),
  });
}

export async function notifyLowStockIfNeeded(
  productIds: string[],
  db: DbClient = prisma
) {
  const uniqueIds = Array.from(new Set(productIds));
  if (uniqueIds.length === 0) return;

  const products = await db.product.findMany({
    where: {
      id: { in: uniqueIds },
      isActive: true,
    },
    select: {
      id: true,
      name: true,
      currentStock: true,
      minStock: true,
      baseUnit: { select: { code: true } },
    },
  });

  const twelveHoursAgo = new Date(Date.now() - 12 * 60 * 60 * 1000);

  for (const product of products) {
    if (Number(product.currentStock) > Number(product.minStock)) continue;

    const existingUnread = await db.notification.findFirst({
      where: {
        type: "LOW_STOCK",
        entityType: "PRODUCT",
        entityId: product.id,
        isRead: false,
        createdAt: { gte: twelveHoursAgo },
      },
      select: { id: true },
    });

    if (existingUnread) continue;

    await notifyAdmins(
      {
        type: "LOW_STOCK",
        title: "Stok Produk Mencapai Batas Minimum",
        message: `${product.name} tersisa ${Number(product.currentStock)} ${product.baseUnit.code} (minimum: ${Number(product.minStock)} ${product.baseUnit.code}).`,
        link: "/inventory",
        entityType: "PRODUCT",
        entityId: product.id,
      },
      { db }
    );
  }
}
