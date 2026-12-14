import { prisma } from "@/lib/prisma";

export async function getAdminReportsData(startDateStr?: string, endDateStr?: string) {
  const now = new Date();
  const start = startDateStr
    ? new Date(`${startDateStr}T00:00:00+07:00`)
    : new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
  const end = endDateStr ? new Date(`${endDateStr}T23:59:59+07:00`) : now;

  const completedSales = await prisma.sale.findMany({
    where: {
      status: "COMPLETED",
      createdAt: { gte: start, lte: end },
    },
    orderBy: { createdAt: "desc" },
    include: {
      cashier: { select: { name: true } },
      customer: { select: { name: true } },
      payments: { select: { method: true, amount: true } },
      items: {
        select: {
          productId: true,
          productNameSnapshot: true,
          baseQty: true,
          unitPrice: true,
          costPriceSnapshot: true,
          subtotal: true,
        },
      },
    },
  });

  const shifts = await prisma.cashierShift.findMany({
    orderBy: { openedAt: "desc" },
    take: 20,
    include: { user: { select: { name: true } } },
  });

  const products = await prisma.product.findMany({
    where: { isActive: true },
    include: { baseUnit: { select: { code: true } }, category: { select: { name: true } } },
  });

  const customers = await prisma.customer.findMany({
    where: { isActive: true, currentDebt: { gt: 0 } },
    select: { currentDebt: true },
  });

  const batches = await prisma.stockBatch.findMany({
    where: { remainingQty: { gt: 0 } },
    include: { product: { select: { name: true, baseUnit: { select: { code: true } } } } },
  });

  let totalRevenue = 0;
  let totalDiscount = 0;
  let totalCost = 0;

  const productAgg = new Map<
    string,
    { name: string; category: string; unit: string; qty: number; revenue: number; profit: number }
  >();
  const prodMeta = new Map(
    products.map((p) => [p.id, { category: p.category.name, unit: p.baseUnit.code }])
  );

  // Grafik harian
  const dailyMap = new Map<string, { label: string; revenue: number; profit: number; transactions: number }>();

  for (const s of completedSales) {
    const rev = Number(s.totalAmount);
    totalRevenue += rev;
    totalDiscount += Number(s.discountAmount);

    let saleCost = 0;
    for (const item of s.items) {
      const itemCost = Number(item.baseQty) * Number(item.costPriceSnapshot);
      const itemSub = Number(item.subtotal);
      saleCost += itemCost;

      const meta = prodMeta.get(item.productId) ?? { category: "-", unit: "pcs" };
      const prev = productAgg.get(item.productId) ?? {
        name: item.productNameSnapshot,
        category: meta.category,
        unit: meta.unit,
        qty: 0,
        revenue: 0,
        profit: 0,
      };
      prev.qty += Number(item.baseQty);
      prev.revenue += itemSub;
      prev.profit += itemSub - itemCost;
      productAgg.set(item.productId, prev);
    }
    totalCost += saleCost;

    const dayKey = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(s.createdAt);
    const dayLabel = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "short",
    }).format(s.createdAt);

    const dayRow = dailyMap.get(dayKey) ?? {
      label: dayLabel,
      revenue: 0,
      profit: 0,
      transactions: 0,
    };
    dayRow.revenue += rev;
    dayRow.profit += rev - saleCost;
    dayRow.transactions += 1;
    dailyMap.set(dayKey, dayRow);
  }

  const grossProfit = totalRevenue - totalCost;
  const chartSeries = Array.from(dailyMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([, v]) => v);

  const topProducts = Array.from(productAgg.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10);

  const lowStockProducts = products
    .filter((p) => Number(p.currentStock) <= Number(p.minStock))
    .map((p) => ({
      id: p.id,
      name: p.name,
      currentStock: Number(p.currentStock),
      minStock: Number(p.minStock),
      unit: p.baseUnit.code,
    }));

  const alertCutoff = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const nearExpiryBatches = batches
    .filter((b) => b.expiryDate && b.expiryDate <= alertCutoff)
    .map((b) => ({
      id: b.id,
      batchNumber: b.batchNumber,
      productName: b.product.name,
      expiryDate: b.expiryDate,
      remainingQty: Number(b.remainingQty),
      unit: b.product.baseUnit.code,
    }));

  const totalReceivable = customers.reduce((sum, c) => sum + Number(c.currentDebt), 0);

  return {
    summary: {
      totalRevenue,
      totalDiscount,
      grossProfit,
      transactionCount: completedSales.length,
      totalReceivable,
      receivableCount: customers.length,
    },
    chartSeries,
    topProducts,
    shifts: shifts.map((sh) => ({
      id: sh.id,
      openedAt: sh.openedAt,
      cashierName: sh.user.name,
      openingCash: Number(sh.openingCash),
      expectedCash: Number(sh.expectedCash),
      closingCash: sh.closingCash !== null ? Number(sh.closingCash) : null,
      cashDifference: sh.cashDifference !== null ? Number(sh.cashDifference) : null,
      status: sh.status,
    })),
    lowStockProducts,
    nearExpiryBatches,
    recentSales: completedSales.slice(0, 8).map((s) => ({
      id: s.id,
      receiptNumber: s.receiptNumber,
      createdAt: s.createdAt,
      cashierName: s.cashier.name,
      customerName: s.customer?.name ?? null,
      paymentMethod: s.payments[0]?.method ?? "CASH",
      totalAmount: Number(s.totalAmount),
      paymentStatus: s.paymentStatus,
      status: s.status,
    })),
  };
}
