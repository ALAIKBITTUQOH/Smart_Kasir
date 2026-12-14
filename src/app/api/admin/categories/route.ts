import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const categorySchema = z.object({
  name: z.string().trim().min(2, "Nama kategori minimal 2 karakter").max(80),
  description: z.string().trim().max(300).optional(),
});

export async function GET() {
  const { errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const categories = await prisma.category.findMany({
    orderBy: { name: "asc" },
    include: {
      _count: { select: { products: true } },
    },
  });

  return NextResponse.json({
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      description: c.description ?? "",
      productCount: c._count.products,
      isActive: c.isActive,
    })),
  });
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse || !user) return errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = categorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data kategori tidak valid." },
      { status: 400 }
    );
  }

  const exists = await prisma.category.findUnique({
    where: { name: parsed.data.name },
  });
  if (exists) {
    return NextResponse.json(
      { error: "Kategori dengan nama tersebut sudah ada." },
      { status: 409 }
    );
  }

  const created = await prisma.category.create({
    data: {
      name: parsed.data.name,
      description: parsed.data.description ?? null,
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: "CATEGORY_CREATED",
      entityType: "CATEGORY",
      entityId: created.id,
      newValues: { name: created.name },
    },
  });

  return NextResponse.json({ category: created }, { status: 201 });
}
