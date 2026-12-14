import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const openShiftSchema = z.object({
  openingCash: z.number().min(0, "Kas awal tidak boleh negatif").default(0),
  notes: z.string().max(300).optional(),
});

export async function GET() {
  const { user, errorResponse } = await requireApiAuth(["ADMIN", "CASHIER"]);
  if (errorResponse || !user) return errorResponse;

  const activeShift = await prisma.cashierShift.findFirst({
    where: {
      userId: user.id,
      status: "OPEN",
    },
    orderBy: { openedAt: "desc" },
  });

  return NextResponse.json({
    shift: activeShift
      ? {
          id: activeShift.id,
          openingCash: Number(activeShift.openingCash),
          expectedCash: Number(activeShift.expectedCash),
          status: activeShift.status,
          openedAt: activeShift.openedAt,
        }
      : null,
  });
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireApiAuth(["ADMIN", "CASHIER"]);
  if (errorResponse || !user) return errorResponse;

  const existing = await prisma.cashierShift.findFirst({
    where: { userId: user.id, status: "OPEN" },
  });
  if (existing) {
    return NextResponse.json({
      shift: {
        id: existing.id,
        openingCash: Number(existing.openingCash),
        expectedCash: Number(existing.expectedCash),
        status: existing.status,
        openedAt: existing.openedAt,
      },
    });
  }

  const body = await request.json().catch(() => ({}));
  const parsed = openShiftSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data shift tidak valid." },
      { status: 400 }
    );
  }

  const created = await prisma.cashierShift.create({
    data: {
      userId: user.id,
      openingCash: parsed.data.openingCash,
      expectedCash: parsed.data.openingCash,
      notes: parsed.data.notes ?? null,
      status: "OPEN",
    },
  });

  return NextResponse.json(
    {
      shift: {
        id: created.id,
        openingCash: Number(created.openingCash),
        expectedCash: Number(created.expectedCash),
        status: created.status,
        openedAt: created.openedAt,
      },
    },
    { status: 201 }
  );
}
