import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { ReceiptPageClient } from "@/components/print/receipt-page-client";
import { getAuthenticatedUser } from "@/lib/auth";
import { formatDateTimeWIB } from "@/lib/format";
import { prisma } from "@/lib/prisma";

async function ReceiptContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ reprint?: string; paper?: string }>;
}) {
  const [{ id }, sp, user] = await Promise.all([
    params,
    searchParams,
    getAuthenticatedUser(),
  ]);

  if (!user) {
    redirect("/login");
  }

  const sale = await prisma.sale.findUnique({
    where: { id },
    include: {
      cashier: { select: { id: true, name: true } },
      customer: { select: { name: true } },
      items: {
        orderBy: { id: "asc" },
        select: {
          productNameSnapshot: true,
          unitNameSnapshot: true,
          qty: true,
          unitPrice: true,
          subtotal: true,
        },
      },
      payments: {
        select: { method: true },
      },
    },
  });

  if (!sale) {
    notFound();
  }

  if (user.role === "CASHIER" && sale.cashierId !== user.id) {
    redirect("/forbidden");
  }

  const setting = await prisma.shopSetting.findFirst();
  const defaultPaperWidth =
    sp.paper === "80mm" || setting?.printerPaperWidth === "80mm"
      ? "80mm"
      : "58mm";

  return (
    <ReceiptPageClient
      receiptNumber={sale.receiptNumber}
      dateTime={formatDateTimeWIB(sale.createdAt)}
      cashierName={sale.cashier.name}
      customerName={sale.customer?.name ?? null}
      items={sale.items.map((item) => ({
        name: item.productNameSnapshot,
        qty: Number(item.qty),
        unit: item.unitNameSnapshot,
        price: Number(item.unitPrice),
        subtotal: Number(item.subtotal),
      }))}
      subtotal={Number(sale.subtotal)}
      discountAmount={Number(sale.discountAmount)}
      totalAmount={Number(sale.totalAmount)}
      paidAmount={Number(sale.paidAmount)}
      changeAmount={Number(sale.changeAmount)}
      remainingDebt={Number(sale.remainingDebt)}
      paymentMethod={sale.payments[0]?.method ?? "CASH"}
      isReprint={sp.reprint === "1"}
      defaultPaperWidth={defaultPaperWidth}
      storeInfo={{
        storeName: setting?.storeName ?? "Toko Sembako Berkah Jaya",
        address: setting?.address ?? "Jl. Raya Pasar Baru No. 42, Sleman",
        phone: setting?.phone ?? "0812-0000-1234",
        receiptFooter:
          setting?.receiptFooter ?? "Terima kasih telah berbelanja.",
      }}
    />
  );
}

export default function ReceiptPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ reprint?: string; paper?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-100 text-sm text-slate-500">
          Menyiapkan halaman struk thermal...
        </div>
      }
    >
      <ReceiptContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
