import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const supplierSchema = z.object({
  name: z.string().trim().min(2, "Nama supplier minimal 2 karakter").max(120),
  phone: z.string().trim().max(30).optional().nullable(),
  address: z.string().trim().max(300).optional().nullable(),
});

export async function GET() {
  const { errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const suppliers = await prisma.supplier.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    include: {
      _count: { select: { purchases: true } },
    },
  });

  return NextResponse.json({
    suppliers: suppliers.map((s) => ({
      id: s.id,
      name: s.name,
      phone: s.phone ?? "-",
      address: s.address ?? "-",
      totalOrders: s._count.purchases,
      isActive: s.isActive,
    })),
  });
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse || !user) return errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = supplierSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data supplier tidak valid." },
      { status: 400 }
    );
  }

  const created = await prisma.supplier.create({
    data: {
      name: parsed.data.name,
      phone: parsed.data.phone || null,
      address: parsed.data.address || null,
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: "SUPPLIER_CREATED",
      entityType: "SUPPLIER",
      entityId: created.id,
      newValues: { name: created.name },
    },
  });

  return NextResponse.json({ supplier: created }, { status: 201 });
}
