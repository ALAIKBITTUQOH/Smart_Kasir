import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const updateProductSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  categoryId: z.string().uuid().optional(),
  minStock: z.number().min(0).optional(),
  isWeighable: z.boolean().optional(),
  sellPrice: z.number().positive().optional(),
  wholesalePrice: z.number().positive().nullable().optional(),
  wholesaleMinQty: z.number().positive().nullable().optional(),
  barcode: z.string().trim().max(60).nullable().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse || !user) return errorResponse;

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = updateProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data pembaruan produk tidak valid." },
      { status: 400 }
    );
  }
  const data = parsed.data;

  const existing = await prisma.product.findUnique({
    where: { id },
    include: {
      productUnits: {
        where: { isDefaultSale: true, isActive: true },
        take: 1,
      },
    },
  });
  if (!existing) {
    return NextResponse.json({ error: "Produk tidak ditemukan." }, { status: 404 });
  }

  const updated = await prisma.$transaction(async (tx) => {
    const prod = await tx.product.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.categoryId !== undefined ? { categoryId: data.categoryId } : {}),
        ...(data.minStock !== undefined ? { minStock: data.minStock } : {}),
        ...(data.isWeighable !== undefined ? { isWeighable: data.isWeighable } : {}),
      },
    });

    const defaultUnit = existing.productUnits[0];
    if (
      defaultUnit &&
      (data.sellPrice !== undefined ||
        data.wholesalePrice !== undefined ||
        data.wholesaleMinQty !== undefined ||
        data.barcode !== undefined)
    ) {
      await tx.productUnit.update({
        where: { id: defaultUnit.id },
        data: {
          ...(data.sellPrice !== undefined ? { sellPrice: data.sellPrice } : {}),
          ...(data.wholesalePrice !== undefined
            ? { wholesalePrice: data.wholesalePrice }
            : {}),
          ...(data.wholesaleMinQty !== undefined
            ? { wholesaleMinQty: data.wholesaleMinQty }
            : {}),
          ...(data.barcode !== undefined ? { barcode: data.barcode || null } : {}),
        },
      });
    }

    await tx.auditLog.create({
      data: {
        userId: user.id,
        action: "PRODUCT_UPDATED",
        entityType: "PRODUCT",
        entityId: id,
        oldValues: { name: existing.name },
        newValues: { name: prod.name },
      },
    });

    return prod;
  });

  return NextResponse.json({ product: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse || !user) return errorResponse;

  const { id } = await context.params;
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Produk tidak ditemukan." }, { status: 404 });
  }

  // Soft-delete agar riwayat penjualan & kartu stok tidak rusak
  await prisma.$transaction(async (tx) => {
    await tx.product.update({
      where: { id },
      data: { isActive: false },
    });
    await tx.productUnit.updateMany({
      where: { productId: id },
      data: { isActive: false },
    });
    await tx.auditLog.create({
      data: {
        userId: user.id,
        action: "PRODUCT_DEACTIVATED",
        entityType: "PRODUCT",
        entityId: id,
        oldValues: { sku: existing.sku, name: existing.name },
      },
    });
  });

  return NextResponse.json({ ok: true });
}
