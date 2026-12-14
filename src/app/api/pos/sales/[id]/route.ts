import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireApiAuth(["ADMIN", "CASHIER"]);
  if (errorResponse || !user) return errorResponse;

  const { id } = await context.params;
  const sale = await prisma.sale.findUnique({
    where: { id },
    include: {
      cashier: { select: { id: true, name: true } },
      customer: { select: { id: true, name: true } },
      items: {
        orderBy: { id: "asc" },
        select: {
          id: true,
          productNameSnapshot: true,
          unitNameSnapshot: true,
          qty: true,
          unitPrice: true,
          subtotal: true,
        },
      },
      payments: {
        select: { method: true, amount: true },
      },
    },
  });

  if (!sale) {
    return NextResponse.json(
      { error: "Transaksi struk tidak ditemukan." },
      { status: 404 }
    );
  }

  if (user.role === "CASHIER" && sale.cashierId !== user.id) {
    return NextResponse.json(
      { error: "Akses ditolak untuk transaksi kasir lain." },
      { status: 403 }
    );
  }

  const shopSetting = await prisma.shopSetting.findFirst();

  return NextResponse.json({
    sale: {
      id: sale.id,
      receiptNumber: sale.receiptNumber,
      createdAt: sale.createdAt,
      status: sale.status,
      paymentStatus: sale.paymentStatus,
      cashierName: sale.cashier.name,
      customerName: sale.customer?.name ?? null,
      subtotal: Number(sale.subtotal),
      discountAmount: Number(sale.discountAmount),
      totalAmount: Number(sale.totalAmount),
      paidAmount: Number(sale.paidAmount),
      changeAmount: Number(sale.changeAmount),
      remainingDebt: Number(sale.remainingDebt),
      paymentMethod: sale.payments[0]?.method ?? "CASH",
      items: sale.items.map((item) => ({
        id: item.id,
        name: item.productNameSnapshot,
        unit: item.unitNameSnapshot,
        qty: Number(item.qty),
        price: Number(item.unitPrice),
        subtotal: Number(item.subtotal),
      })),
    },
    shopSetting: shopSetting
      ? {
          storeName: shopSetting.storeName,
          address: shopSetting.address,
          phone: shopSetting.phone,
          receiptFooter: shopSetting.receiptFooter,
          printerPaperWidth:
            shopSetting.printerPaperWidth === "80mm" ? "80mm" : "58mm",
        }
      : null,
  });
}
