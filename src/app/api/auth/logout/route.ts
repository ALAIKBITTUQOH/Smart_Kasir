import { NextResponse } from "next/server";
import { clearSessionCookie, getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST() {
  try {
    const session = await getServerSession();
    if (session) {
      await prisma.auditLog
        .create({
          data: {
            userId: session.userId,
            action: "LOGOUT",
            entityType: "USER",
            entityId: session.userId,
          },
        })
        .catch(() => null);
    }
  } finally {
    // Tetap hapus cookie walau audit log gagal
  }

  const response = NextResponse.json({ ok: true });
  return clearSessionCookie(response);
}
