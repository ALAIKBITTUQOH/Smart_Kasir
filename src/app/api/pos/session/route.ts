import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const { user, errorResponse } = await requireApiAuth(["ADMIN", "CASHIER"]);
  if (errorResponse || !user) return errorResponse;

  const shopSetting = await prisma.shopSetting.findFirst({
    select: {
      storeName: true,
      address: true,
      phone: true,
      printerPaperWidth: true,
      printerConnectionMode: true,
      autoPrintReceipt: true,
    },
  });

  return NextResponse.json({
    user,
    shopSetting,
  });
}
