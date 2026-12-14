import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const { errorResponse } = await requireApiAuth(["ADMIN", "CASHIER"]);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") ?? "").trim();
  const categoryId = searchParams.get("categoryId");

  const products = await prisma.product.findMany({
    where: {
      isActive: true,
      ...(categoryId && categoryId !== "ALL" ? { categoryId } : {}),
      ...(query
        ? {
            OR: [
              { name: { contains: query, mode: "insensitive" } },
              { sku: { contains: query, mode: "insensitive" } },
              {
                productUnits: {
                  some: {
                    isActive: true,
                    barcode: { contains: query, mode: "insensitive" },
                  },
                },
              },
            ],
          }
        : {}),
    },
    orderBy: { name: "asc" },
    include: {
      category: { select: { id: true, name: true } },
      baseUnit: { select: { id: true, code: true, name: true } },
      productUnits: {
        where: { isActive: true },
        orderBy: [{ isDefaultSale: "desc" }, { conversionFactor: "asc" }],
        include: {
          unit: { select: { id: true, code: true, name: true } },
        },
      },
    },
  });

  const categories = await prisma.category.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  return NextResponse.json({
    products: products.map((p) => ({
      id: p.id,
      sku: p.sku,
      name: p.name,
      category: p.category,
      baseUnit: p.baseUnit,
      currentStock: Number(p.currentStock),
      minStock: Number(p.minStock),
      isWeighable: p.isWeighable,
      units: p.productUnits.map((pu) => ({
        id: pu.id,
        unitCode: pu.unit.code,
        unitName: pu.unit.name,
        barcode: pu.barcode,
        conversionFactor: Number(pu.conversionFactor),
        sellPrice: Number(pu.sellPrice),
        wholesalePrice: pu.wholesalePrice ? Number(pu.wholesalePrice) : null,
        wholesaleMinQty: pu.wholesaleMinQty ? Number(pu.wholesaleMinQty) : null,
        isDefaultSale: pu.isDefaultSale,
      })),
    })),
    categories,
  });
}
