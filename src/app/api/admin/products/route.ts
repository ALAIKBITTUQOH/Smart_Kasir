import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const createProductSchema = z.object({
  sku: z.string().trim().min(2, "SKU minimal 2 karakter").max(50),
  name: z.string().trim().min(2, "Nama produk minimal 2 karakter").max(150),
  categoryId: z.string().uuid("Kategori tidak valid"),
  baseUnitId: z.string().uuid("Satuan dasar tidak valid"),
  minStock: z.number().min(0, "Stok minimum tidak boleh negatif").default(0),
  avgCostPrice: z.number().min(0, "HPP tidak boleh negatif").default(0),
  isWeighable: z.boolean().default(false),
  barcode: z.string().trim().max(60).optional().nullable(),
  sellPrice: z.number().positive("Harga jual harus lebih dari 0"),
  wholesalePrice: z.number().positive().optional().nullable(),
  wholesaleMinQty: z.number().positive().optional().nullable(),
});

export async function GET() {
  const { errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const [products, categories, units] = await Promise.all([
    prisma.product.findMany({
      where: { isActive: true },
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
    }),
    prisma.category.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.unit.findMany({
      orderBy: { code: "asc" },
      select: { id: true, code: true, name: true },
    }),
  ]);

  return NextResponse.json({
    products: products.map((p) => ({
      id: p.id,
      sku: p.sku,
      name: p.name,
      category: p.category,
      baseUnit: p.baseUnit,
      currentStock: Number(p.currentStock),
      minStock: Number(p.minStock),
      avgCostPrice: Number(p.avgCostPrice),
      isWeighable: p.isWeighable,
      isActive: p.isActive,
      units: p.productUnits.map((u) => ({
        id: u.id,
        unitId: u.unitId,
        unitCode: u.unit.code,
        unitName: u.unit.name,
        barcode: u.barcode,
        conversionFactor: Number(u.conversionFactor),
        sellPrice: Number(u.sellPrice),
        wholesalePrice: u.wholesalePrice ? Number(u.wholesalePrice) : null,
        wholesaleMinQty: u.wholesaleMinQty ? Number(u.wholesaleMinQty) : null,
        isDefaultSale: u.isDefaultSale,
      })),
    })),
    categories,
    units,
  });
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse || !user) return errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = createProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data produk tidak valid." },
      { status: 400 }
    );
  }
  const data = parsed.data;

  const existingSku = await prisma.product.findUnique({
    where: { sku: data.sku },
    select: { id: true },
  });
  if (existingSku) {
    return NextResponse.json(
      { error: "SKU sudah digunakan oleh produk lain." },
      { status: 409 }
    );
  }

  if (data.barcode) {
    const existingBarcode = await prisma.productUnit.findUnique({
      where: { barcode: data.barcode },
      select: { id: true },
    });
    if (existingBarcode) {
      return NextResponse.json(
        { error: "Barcode sudah digunakan oleh produk lain." },
        { status: 409 }
      );
    }
  }

  const created = await prisma.$transaction(async (tx) => {
    const product = await tx.product.create({
      data: {
        sku: data.sku,
        name: data.name,
        categoryId: data.categoryId,
        baseUnitId: data.baseUnitId,
        minStock: data.minStock,
        avgCostPrice: data.avgCostPrice,
        isWeighable: data.isWeighable,
        productUnits: {
          create: {
            unitId: data.baseUnitId,
            barcode: data.barcode || null,
            conversionFactor: 1,
            sellPrice: data.sellPrice,
            wholesalePrice: data.wholesalePrice ?? null,
            wholesaleMinQty: data.wholesaleMinQty ?? null,
            isDefaultSale: true,
          },
        },
      },
      include: {
        category: { select: { id: true, name: true } },
        baseUnit: { select: { id: true, code: true, name: true } },
        productUnits: {
          include: { unit: { select: { id: true, code: true, name: true } } },
        },
      },
    });

    await tx.auditLog.create({
      data: {
        userId: user.id,
        action: "PRODUCT_CREATED",
        entityType: "PRODUCT",
        entityId: product.id,
        newValues: { sku: product.sku, name: product.name },
      },
    });

    return product;
  });

  return NextResponse.json({ product: created }, { status: 201 });
}
