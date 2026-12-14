import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyAdmins, notifyUser } from "@/services/notification.service";

const approvalActionSchema = z.object({
  action: z.enum(["APPROVE", "REJECT"]),
});

const uuidSchema = z.string().uuid("ID pengguna tidak valid.");

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user: actor, errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse || !actor) return errorResponse;

  const { id } = await context.params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: "ID pengguna tidak valid." },
      { status: 400 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsedBody = approvalActionSchema.safeParse(body);
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: "Aksi tidak valid. Gunakan APPROVE atau REJECT." },
      { status: 400 }
    );
  }

  const target = await prisma.user.findFirst({
    where: { id: parsedId.data, deletedAt: null },
    select: {
      id: true,
      name: true,
      username: true,
      role: true,
      status: true,
      isActive: true,
    },
  });

  if (!target) {
    return NextResponse.json(
      { error: "Pengguna tidak ditemukan." },
      { status: 404 }
    );
  }

  if (target.id === actor.id) {
    return NextResponse.json(
      { error: "Anda tidak dapat mengubah status persetujuan akun sendiri." },
      { status: 400 }
    );
  }

  const { action } = parsedBody.data;

  if (action === "APPROVE" && target.status === "ACTIVE" && target.isActive) {
    return NextResponse.json(
      { error: "Akun ini sudah berstatus ACTIVE." },
      { status: 400 }
    );
  }

  if (action === "REJECT" && target.status !== "PENDING") {
    return NextResponse.json(
      { error: "Hanya akun berstatus PENDING yang dapat ditolak." },
      { status: 400 }
    );
  }

  const nextStatus = action === "APPROVE" ? "ACTIVE" : "REJECTED";
  const nextIsActive = action === "APPROVE";

  const updated = await prisma.user.update({
    where: { id: target.id },
    data: {
      status: nextStatus,
      isActive: nextIsActive,
    },
    select: {
      id: true,
      name: true,
      username: true,
      role: true,
      status: true,
      isActive: true,
      createdAt: true,
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: actor.id,
      action: action === "APPROVE" ? "USER_APPROVED" : "USER_REJECTED",
      entityType: "USER",
      entityId: target.id,
      oldValues: {
        status: target.status,
        isActive: target.isActive,
      },
      newValues: {
        status: updated.status,
        isActive: updated.isActive,
      },
    },
  });

  await notifyUser(target.id, {
    type: action === "APPROVE" ? "USER_APPROVED" : "USER_REJECTED",
    title:
      action === "APPROVE"
        ? "Akun Kasir Disetujui"
        : "Pendaftaran Akun Ditolak",
    message:
      action === "APPROVE"
        ? `Akun Anda (@${updated.username}) telah disetujui dan diaktifkan oleh ${actor.name}.`
        : `Pendaftaran akun Anda (@${updated.username}) ditolak oleh ${actor.name}.`,
    link: "/dashboard",
    entityType: "USER",
    entityId: target.id,
  });

  await notifyAdmins(
    {
      type: action === "APPROVE" ? "USER_APPROVED" : "USER_REJECTED",
      title:
        action === "APPROVE"
          ? "Akun Kasir Disetujui"
          : "Pendaftaran Kasir Ditolak",
      message: `${actor.name} ${
        action === "APPROVE" ? "menyetujui" : "menolak"
      } pendaftaran akun ${updated.name} (@${updated.username}).`,
      link: "/users",
      entityType: "USER",
      entityId: target.id,
    },
    { excludeUserId: actor.id }
  );

  return NextResponse.json({ user: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user: actor, errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse || !actor) return errorResponse;

  const { id } = await context.params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: "ID pengguna tidak valid." },
      { status: 400 }
    );
  }

  const target = await prisma.user.findFirst({
    where: { id: parsedId.data, deletedAt: null },
    select: {
      id: true,
      name: true,
      username: true,
      role: true,
      status: true,
      isActive: true,
      _count: {
        select: {
          shifts: true,
          sales: true,
          voidedSales: true,
          purchases: true,
          creditPayments: true,
          stockMovements: true,
          createdOpnames: true,
          approvedOpnames: true,
          auditLogs: true,
        },
      },
    },
  });

  if (!target) {
    return NextResponse.json(
      { error: "Pengguna tidak ditemukan atau sudah dihapus." },
      { status: 404 }
    );
  }

  if (target.id === actor.id) {
    return NextResponse.json(
      { error: "Anda tidak dapat menghapus akun milik Anda sendiri." },
      { status: 400 }
    );
  }

  if (target.role === "ADMIN" && target.isActive && target.status === "ACTIVE") {
    const activeAdminCount = await prisma.user.count({
      where: {
        role: "ADMIN",
        status: "ACTIVE",
        isActive: true,
        deletedAt: null,
      },
    });

    if (activeAdminCount <= 1) {
      return NextResponse.json(
        {
          error:
            "Tidak dapat menghapus satu-satunya akun ADMIN aktif yang tersisa.",
        },
        { status: 400 }
      );
    }
  }

  const deletedAt = new Date();
  const totalRelations =
    target._count.shifts +
    target._count.sales +
    target._count.voidedSales +
    target._count.purchases +
    target._count.creditPayments +
    target._count.stockMovements +
    target._count.createdOpnames +
    target._count.approvedOpnames +
    target._count.auditLogs;

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: target.id },
      data: {
        deletedAt,
        isActive: false,
      },
    });

    await tx.auditLog.create({
      data: {
        userId: actor.id,
        action: "USER_DELETED",
        entityType: "USER",
        entityId: target.id,
        oldValues: {
          name: target.name,
          username: target.username,
          role: target.role,
          status: target.status,
          isActive: target.isActive,
        },
        newValues: {
          deletedAt: deletedAt.toISOString(),
          isActive: false,
          strategy: "SOFT_DELETE",
          preservedRelationsCount: totalRelations,
        },
      },
    });
  });

  await notifyAdmins(
    {
      type: "SYSTEM",
      title: "Akun Pengguna Dihapus",
      message: `${actor.name} menghapus akun ${target.name} (@${target.username}, ${target.role}).`,
      link: "/users",
      entityType: "USER",
      entityId: target.id,
    },
    { excludeUserId: actor.id }
  );

  return NextResponse.json({
    message: `Akun ${target.name} (@${target.username}) berhasil dihapus.`,
    deletedUserId: target.id,
    strategy: "SOFT_DELETE",
  });
}
