import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PosServiceError, processPosSale } from "@/services/pos-sale.service";

export async function GET() {
  const { user, errorResponse } = await requireApiAuth(["ADMIN", "CASHIER"]);
  if (errorResponse || !user) return errorResponse;

  const sales = await prisma.sale.findMany({
    where: user.role === "ADMIN" ? {} : { cashierId: user.id },
    orderBy: { createdAt: "desc" },
    take: 20,
    include: {
      cashier: { select: { name: true } },
      payments: { select: { method: true, amount: true } },
      items: {
        select: {
          id: true,
          productNameSnapshot: true,
          unitNameSnapshot: true,
          qty: true,
          unitPrice: true,
          subtotal: true,
        },
      },
    },
  });

  return NextResponse.json({ sales });
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireApiAuth(["ADMIN", "CASHIER"]);
  if (errorResponse || !user) return errorResponse;

  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json(
      { error: "Body request JSON tidak valid." },
      { status: 400 }
    );
  }

  try {
    const result = await processPosSale(body, user.id);
    const { sale, idempotentReplay } = result;

    return NextResponse.json(
      {
        idempotentReplay,
        sale: {
          id: sale.id,
          receiptNumber: sale.receiptNumber,
          status: sale.status,
          paymentStatus: sale.paymentStatus,
          subtotal: Number(sale.subtotal),
          discountAmount: Number(sale.discountAmount),
          totalAmount: Number(sale.totalAmount),
          paidAmount: Number(sale.paidAmount),
          changeAmount: Number(sale.changeAmount),
          remainingDebt: Number(sale.remainingDebt),
          createdAt: sale.createdAt,
          items: sale.items.map((item) => ({
            id: item.id,
            productName: item.productNameSnapshot,
            unitName: item.unitNameSnapshot,
            qty: Number(item.qty),
            unitPrice: Number(item.unitPrice),
            costPriceSnapshot: Number(item.costPriceSnapshot),
            subtotal: Number(item.subtotal),
          })),
          payments: sale.payments.map((p) => ({
            method: p.method,
            amount: Number(p.amount),
          })),
        },
      },
      { status: idempotentReplay ? 200 : 201 }
    );
  } catch (err) {
    if (err instanceof PosServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    console.error("POS sale error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan server saat memproses transaksi." },
      { status: 500 }
    );
  }
}
