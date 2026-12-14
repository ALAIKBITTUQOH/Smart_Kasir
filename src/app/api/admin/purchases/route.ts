import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { receiveSupplierPurchase } from "@/services/purchase.service";

export async function GET() {
  const { errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const [purchases, suppliers, products, units] = await Promise.all([
    prisma.purchase.findMany({
      orderBy: { purchasedAt: "desc" },
      take: 30,
      include: {
        supplier: { select: { name: true } },
        createdBy: { select: { name: true } },
        _count: { select: { items: true } },
      },
    }),
    prisma.supplier.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.product.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        sku: true,
        baseUnit: { select: { id: true, code: true, name: true } },
      },
    }),
    prisma.unit.findMany({
      orderBy: { code: "asc" },
      select: { id: true, code: true, name: true },
    }),
  ]);

  return NextResponse.json({
    purchases: purchases.map((p) => ({
      id: p.id,
      invoiceNumber: p.invoiceNumber,
      supplierName: p.supplier.name,
      purchasedAt: p.purchasedAt,
      itemCount: p._count.items,
      totalAmount: Number(p.totalAmount),
      status: p.status,
      createdBy: p.createdBy.name,
    })),
    suppliers,
    products,
    units,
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
    const purchase = await receiveSupplierPurchase(body, user.id);
    return NextResponse.json({ purchase }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal menyimpan pembelian.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
