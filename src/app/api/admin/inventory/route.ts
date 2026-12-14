import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { recordStockOpname } from "@/services/inventory.service";

export async function GET() {
  const { errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const [setting, products, batches, movements] = await Promise.all([
    prisma.shopSetting.findFirst({ select: { expiryAlertDays: true } }),
    prisma.product.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      include: { baseUnit: { select: { code: true } } },
    }),
    prisma.stockBatch.findMany({
      where: { remainingQty: { gt: 0 } },
      orderBy: [{ expiryDate: "asc" }, { receivedAt: "asc" }],
      include: {
        product: {
          select: { name: true, sku: true, baseUnit: { select: { code: true } } },
        },
      },
    }),
    prisma.stockMovement.findMany({
      orderBy: { createdAt: "desc" },
      take: 40,
      include: {
        product: {
          select: { name: true, baseUnit: { select: { code: true } } },
        },
        createdBy: { select: { name: true } },
      },
    }),
  ]);

  const alertDays = setting?.expiryAlertDays ?? 30;
  const now = new Date();
  const alertCutoff = new Date(now.getTime() + alertDays * 24 * 60 * 60 * 1000);

  const mappedBatches = batches.map((b) => {
    let status: "AMAN" | "MENDEKATI_ED" | "KEDALUWARSA" = "AMAN";
    if (b.expiryDate) {
      if (b.expiryDate < now) status = "KEDALUWARSA";
      else if (b.expiryDate <= alertCutoff) status = "MENDEKATI_ED";
    }
    return {
      id: b.id,
      batchNumber: b.batchNumber,
      productName: b.product.name,
      sku: b.product.sku,
      baseUnit: b.product.baseUnit.code,
      receivedAt: b.receivedAt,
      expiryDate: b.expiryDate,
      initialQty: Number(b.initialQty),
      remainingQty: Number(b.remainingQty),
      unitCostPerBase: Number(b.unitCostPerBase),
      status,
    };
  });

  const mappedProducts = products.map((p) => ({
    id: p.id,
    sku: p.sku,
    name: p.name,
    baseUnit: p.baseUnit.code,
    currentStock: Number(p.currentStock),
    minStock: Number(p.minStock),
    avgCostPrice: Number(p.avgCostPrice),
    isLow: Number(p.currentStock) <= Number(p.minStock),
  }));

  const totalInventoryValue = mappedProducts.reduce(
    (sum, p) => sum + p.currentStock * p.avgCostPrice,
    0
  );

  return NextResponse.json({
    summary: {
      totalInventoryValue,
      activeBatchesCount: mappedBatches.length,
      lowStockCount: mappedProducts.filter((p) => p.isLow).length,
      nearExpiryCount: mappedBatches.filter((b) => b.status !== "AMAN").length,
    },
    products: mappedProducts,
    batches: mappedBatches,
    movements: movements.map((m) => ({
      id: m.id,
      createdAt: m.createdAt,
      productName: m.product.name,
      unit: m.product.baseUnit.code,
      type: m.movementType,
      qtyChange: Number(m.qtyChange),
      stockBefore: Number(m.stockBefore),
      stockAfter: Number(m.stockAfter),
      reference: m.note ?? m.referenceType,
      actor: m.createdBy.name,
    })),
  });
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse || !user) return errorResponse;

  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  try {
    const opname = await recordStockOpname(body, user.id);
    return NextResponse.json({ opname }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal menyimpan opname.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
