"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  Bell,
  Boxes,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Store,
  Tags,
  Trash2,
  Truck,
  User,
  UserPlus,
  Users,
} from "lucide-react";
import { cn } from "cn";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { formatDateTimeWIB } from "@/lib/format";
import type { UserRole } from "@/lib/permissions";

export interface AuthenticatedShellUser {
  id: string;
  name: string;
  username: string;
  role: UserRole;
}

interface NotificationItem {
  id: string;
  type:
    | "USER_PENDING_APPROVAL"
    | "USER_APPROVED"
    | "USER_REJECTED"
    | "LOW_STOCK"
    | "PURCHASE_RECEIVED"
    | "SALE_COMPLETED"
    | "SYSTEM";
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

function getNotificationIcon(type: NotificationItem["type"]) {
  switch (type) {
    case "USER_PENDING_APPROVAL":
      return <UserPlus className="mt-0.5 size-4 shrink-0 text-amber-500" />;
    case "USER_APPROVED":
      return <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />;
    case "USER_REJECTED":
      return <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-500" />;
    case "LOW_STOCK":
      return <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-500" />;
    case "PURCHASE_RECEIVED":
      return <ShoppingBag className="mt-0.5 size-4 shrink-0 text-blue-600" />;
    case "SALE_COMPLETED":
      return <ShoppingCart className="mt-0.5 size-4 shrink-0 text-emerald-600" />;
    default:
      return <Bell className="mt-0.5 size-4 shrink-0 text-slate-500" />;
  }
}

interface NavGroup {
  label: string;
  items: {
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    adminOnly?: boolean;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Utama",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/pos", label: "Kasir (POS)", icon: ShoppingCart },
    ],
  },
  {
    label: "Inventori Sembako",
    items: [
      { href: "/products", label: "Produk", icon: Package, adminOnly: true },
      { href: "/categories", label: "Kategori", icon: Tags, adminOnly: true },
      { href: "/inventory", label: "Stok & Batch FEFO", icon: Boxes, adminOnly: true },
    ],
  },
  {
    label: "Kulakan & Relasi",
    items: [
      { href: "/suppliers", label: "Supplier", icon: Truck, adminOnly: true },
      { href: "/purchases", label: "Pembelian", icon: ShoppingBag, adminOnly: true },
    ],
  },
  {
    label: "Keuangan & Sistem",
    items: [
      { href: "/transactions", label: "Transaksi & Kasbon", icon: CreditCard },
      { href: "/reports", label: "Laporan", icon: BarChart3, adminOnly: true },
      { href: "/users", label: "Pengguna", icon: Users, adminOnly: true },
      { href: "/settings", label: "Pengaturan", icon: Settings, adminOnly: true },
    ],
  },
];

function SidebarContent({
  pathname,
  collapsed,
  role,
  onLogout,
  onNavigate,
}: {
  pathname: string;
  collapsed: boolean;
  role: UserRole;
  onLogout: () => void;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex h-full flex-col bg-gradient-to-b from-blue-900 via-blue-800 to-blue-950 text-white">
      <div className="flex h-16 items-center gap-3 border-b border-white/15 px-4">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-blue-700 shadow-sm">
          <Store className="size-5" />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-base font-bold tracking-tight">
                SmartKasir
              </span>
              <span className="rounded bg-blue-500/40 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-blue-100">
                POS
              </span>
            </div>
            <p className="truncate text-[11px] text-blue-200">
              Toko Sembako Berkah
            </p>
          </div>
        )}
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter(
            (item) => role === "ADMIN" || !item.adminOnly
          );
          if (visibleItems.length === 0) return null;

          return (
            <div key={group.label} className="space-y-1">
              {!collapsed && (
                <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-blue-300/80">
                  {group.label}
                </p>
              )}
              {visibleItems.map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === item.href ||
                  (item.href !== "/" && pathname.startsWith(item.href + "/"));

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                      isActive
                        ? "bg-white text-blue-700 shadow-sm font-semibold"
                        : "text-blue-100 hover:bg-white/10 hover:text-white",
                      collapsed && "justify-center px-2"
                    )}
                  >
                    <Icon
                      className={cn(
                        "size-4 shrink-0",
                        isActive ? "text-blue-700" : "text-blue-200"
                      )}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>

      <div className="border-t border-white/15 p-3">
        <button
          type="button"
          onClick={onLogout}
          className={cn(
            "flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-blue-100 transition-colors hover:bg-white/10 hover:text-white",
            collapsed && "justify-center px-2"
          )}
        >
          <LogOut className="size-4 shrink-0 text-blue-200" />
          {!collapsed && <span>Keluar (Logout)</span>}
        </button>
      </div>
    </div>
  );
}

export function AppShell({
  children,
  currentUser,
}: {
  children: ReactNode;
  currentUser: AuthenticatedShellUser;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [editedName, setEditedName] = useState<string | null>(null);
  const displayName = editedName ?? currentUser.name;

  // Notifications state
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);

  // Profile dialog state
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileNameInput, setProfileNameInput] = useState(currentUser.name);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Change password dialog state
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const fetchNotifications = useCallback(async (showSpinner = false) => {
    if (showSpinner) setNotifLoading(true);
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setNotifications(data.notifications ?? []);
      setUnreadCount(data.unreadCount ?? 0);
    } catch {
      // Abaikan error jaringan sementara saat polling
    } finally {
      if (showSpinner) setNotifLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadInitial = () => {
      fetch("/api/notifications", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!cancelled && data) {
            setNotifications(data.notifications ?? []);
            setUnreadCount(data.unreadCount ?? 0);
          }
        })
        .catch(() => null);
    };

    loadInitial();
    const interval = setInterval(loadInitial, 30000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  async function handleMarkAsRead(id: string) {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
    await fetch(`/api/notifications/${id}`, { method: "PATCH" }).catch(() => null);
  }

  async function handleMarkAllRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    await fetch("/api/notifications", { method: "PATCH" }).catch(() => null);
  }

  async function handleDeleteNotification(id: string, wasUnread: boolean) {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    if (wasUnread) {
      setUnreadCount((prev) => Math.max(0, prev - 1));
    }
    await fetch(`/api/notifications/${id}`, { method: "DELETE" }).catch(() => null);
  }

  async function handleNotificationClick(item: NotificationItem) {
    if (!item.isRead) {
      await handleMarkAsRead(item.id);
    }
    setNotifOpen(false);
    if (item.link) {
      router.push(item.link);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileFeedback(null);
    setProfileSaving(true);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: profileNameInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileFeedback({
          type: "error",
          message: data.error ?? "Gagal memperbarui profil.",
        });
        return;
      }
      const nextName = data.user?.name ?? profileNameInput.trim();
      setEditedName(nextName);
      setProfileNameInput(nextName);
      setProfileFeedback({
        type: "success",
        message: data.message ?? "Profil berhasil diperbarui.",
      });
      router.refresh();
    } catch {
      setProfileFeedback({
        type: "error",
        message: "Gagal menghubungi server.",
      });
    } finally {
      setProfileSaving(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordFeedback(null);
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({
        type: "error",
        message: "Konfirmasi password baru tidak cocok.",
      });
      return;
    }
    setPasswordSaving(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPasswordFeedback({
          type: "error",
          message: data.error ?? "Gagal mengubah password.",
        });
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordFeedback({
        type: "success",
        message: data.message ?? "Password berhasil diperbarui.",
      });
    } catch {
      setPasswordFeedback({
        type: "error",
        message: "Gagal menghubungi server.",
      });
    } finally {
      setPasswordSaving(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/login");
      router.refresh();
    }
  }

  const initials = displayName
    .split(" ")
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside
        className={cn(
          "no-print hidden shrink-0 transition-all duration-200 lg:block",
          collapsed ? "w-[74px]" : "w-64"
        )}
      >
        <div className="sticky top-0 h-screen">
          <SidebarContent
            pathname={pathname}
            collapsed={collapsed}
            role={currentUser.role}
            onLogout={handleLogout}
          />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-2.5">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger
                render={
                  <Button
                    variant="outline"
                    size="icon"
                    className="border-slate-200 text-slate-700 lg:hidden"
                    aria-label="Buka Menu Navigasi"
                  />
                }
              >
                <Menu className="size-5" />
              </SheetTrigger>
              <SheetContent side="left" className="w-72 border-0 p-0">
                <SheetHeader className="sr-only">
                  <SheetTitle>Navigasi SmartKasir</SheetTitle>
                </SheetHeader>
                <SidebarContent
                  pathname={pathname}
                  collapsed={false}
                  role={currentUser.role}
                  onLogout={handleLogout}
                  onNavigate={() => setMobileOpen(false)}
                />
              </SheetContent>
            </Sheet>

            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => setCollapsed((c) => !c)}
              className="hidden text-slate-500 hover:bg-blue-50 hover:text-blue-700 lg:inline-flex"
              aria-label="Toggle Sidebar"
            >
              {collapsed ? (
                <ChevronRight className="size-4" />
              ) : (
                <ChevronLeft className="size-4" />
              )}
            </Button>

            <div className="hidden items-center gap-2 rounded-full border border-blue-100 bg-blue-50/70 px-3 py-1 text-xs sm:flex">
              <span className="size-2 rounded-full bg-emerald-500" />
              <span className="font-medium text-blue-900">
                PostgreSQL + Prisma Terhubung
              </span>
              <span className="text-blue-300">•</span>
              <span className="font-semibold text-blue-700">
                {currentUser.role}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {pathname !== "/pos" && (
              <Link href="/pos">
                <Button
                  size="sm"
                  className="gap-1.5 bg-blue-600 text-white hover:bg-blue-700 shadow-xs"
                >
                  <ShoppingCart className="size-4" />
                  <span className="hidden sm:inline">Buka Kasir</span>
                </Button>
              </Link>
            )}

            <DropdownMenu
              open={notifOpen}
              onOpenChange={(open) => {
                setNotifOpen(open);
                if (open) {
                  void fetchNotifications(notifications.length === 0);
                }
              }}
            >
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="outline"
                    size="icon"
                    className="relative border-slate-200 text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                    aria-label="Notifikasi SmartKasir"
                  />
                }
              >
                <Bell className="size-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex min-w-4 h-4 px-1 items-center justify-center rounded-full bg-blue-600 text-[10px] font-bold text-white">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-80 sm:w-96 p-0">
                <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-900">
                      Notifikasi
                    </span>
                    <Badge
                      variant="secondary"
                      className="bg-blue-50 text-[10px] text-blue-700"
                    >
                      {unreadCount} belum dibaca
                    </Badge>
                  </div>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:text-blue-700 hover:underline"
                    >
                      <CheckCheck className="size-3.5" />
                      Tandai semua dibaca
                    </button>
                  )}
                </div>

                <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                  {notifLoading ? (
                    <div className="py-8 text-center text-xs text-slate-500">
                      Memuat notifikasi...
                    </div>
                  ) : notifications.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-1.5 py-8 text-center">
                      <Bell className="size-6 text-slate-300" />
                      <p className="text-xs font-medium text-slate-600">
                        Belum ada notifikasi
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Aktivitas toko dan sistem akan muncul di sini.
                      </p>
                    </div>
                  ) : (
                    notifications.map((item) => (
                      <div
                        key={item.id}
                        className={cn(
                          "group flex items-start gap-2.5 px-3 py-2.5 transition-colors hover:bg-slate-50",
                          !item.isRead && "bg-blue-50/40"
                        )}
                      >
                        {getNotificationIcon(item.type)}
                        <button
                          type="button"
                          onClick={() => void handleNotificationClick(item)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-semibold text-slate-900">
                              {item.title}
                            </span>
                            {!item.isRead && (
                              <span className="size-1.5 shrink-0 rounded-full bg-blue-600" />
                            )}
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600">
                            {item.message}
                          </p>
                          <p className="mt-1 text-[10px] text-slate-400">
                            {formatDateTimeWIB(item.createdAt)}
                          </p>
                        </button>
                        <div className="flex shrink-0 items-center gap-1">
                          {!item.isRead && (
                            <button
                              type="button"
                              title="Tandai sudah dibaca"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleMarkAsRead(item.id);
                              }}
                              className="rounded p-1 text-slate-400 hover:bg-blue-100 hover:text-blue-700"
                            >
                              <Check className="size-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            title="Hapus notifikasi"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleDeleteNotification(item.id, !item.isRead);
                            }}
                            className="rounded p-1 text-slate-400 hover:bg-rose-100 hover:text-rose-600"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {currentUser.role === "ADMIN" && (
                  <div className="border-t border-slate-100 px-3 py-2 text-center">
                    <Link
                      href="/inventory"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs font-semibold text-blue-600 hover:underline"
                    >
                      Kelola Stok & Batch FEFO →
                    </Link>
                  </div>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="ghost"
                    className="flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-blue-50"
                  />
                }
              >
                <Avatar className="size-8 border border-blue-200 bg-blue-600 text-white">
                  <AvatarFallback className="bg-blue-600 text-xs font-semibold text-white">
                    {initials || "SK"}
                  </AvatarFallback>
                </Avatar>
                <div className="hidden text-left md:block">
                  <div className="text-xs font-semibold text-slate-900">
                    {displayName}
                  </div>
                  <div className="text-[10px] font-medium text-blue-600">
                    @{currentUser.username} • {currentUser.role}
                  </div>
                </div>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="px-2 py-1.5">
                  <div className="text-xs font-semibold text-slate-900">
                    {displayName}
                  </div>
                  <div className="text-[11px] font-normal text-slate-500">
                    @{currentUser.username} •{" "}
                    <span className="font-semibold text-blue-600">
                      {currentUser.role}
                    </span>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => {
                    setProfileFeedback(null);
                    setProfileNameInput(displayName);
                    setProfileOpen(true);
                  }}
                  className="cursor-pointer gap-2"
                >
                  <User className="size-4" />
                  <span>Profil Saya</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    setPasswordFeedback(null);
                    setCurrentPassword("");
                    setNewPassword("");
                    setConfirmPassword("");
                    setPasswordOpen(true);
                  }}
                  className="cursor-pointer gap-2"
                >
                  <KeyRound className="size-4" />
                  <span>Ganti Password</span>
                </DropdownMenuItem>
                {currentUser.role === "ADMIN" && (
                  <DropdownMenuItem
                    onClick={() => router.push("/settings")}
                    className="cursor-pointer gap-2"
                  >
                    <Settings className="size-4" />
                    <span>Pengaturan Toko</span>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  disabled={loggingOut}
                  onClick={handleLogout}
                  className="cursor-pointer gap-2 text-rose-600"
                >
                  <LogOut className="size-4" />
                  <span>{loggingOut ? "Keluar..." : "Keluar (Logout)"}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <div className="mx-auto max-w-7xl space-y-6">{children}</div>
        </main>
      </div>

      <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Profil Saya</DialogTitle>
            <DialogDescription>
              Lihat dan perbarui informasi profil akun Anda yang tersimpan di database.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveProfile} className="space-y-4 py-1">
            {profileFeedback && (
              <Alert
                variant={profileFeedback.type === "error" ? "destructive" : "default"}
                className={
                  profileFeedback.type === "error"
                    ? "border-rose-200 bg-rose-50 text-rose-800"
                    : "border-emerald-200 bg-emerald-50 text-emerald-800"
                }
              >
                {profileFeedback.type === "error" ? (
                  <AlertCircle className="size-4" />
                ) : (
                  <CheckCircle2 className="size-4 text-emerald-600" />
                )}
                <AlertDescription>{profileFeedback.message}</AlertDescription>
              </Alert>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="profile-name">Nama Lengkap</Label>
              <Input
                id="profile-name"
                required
                minLength={2}
                maxLength={100}
                value={profileNameInput}
                onChange={(e) => setProfileNameInput(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Username</Label>
                <Input value={currentUser.username} disabled className="bg-slate-50 font-mono text-xs" />
              </div>
              <div className="space-y-1.5">
                <Label>Peran (Role)</Label>
                <Input value={currentUser.role} disabled className="bg-slate-50 font-semibold text-xs" />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setProfileOpen(false)}
              >
                Tutup
              </Button>
              <Button
                type="submit"
                disabled={profileSaving}
                className="bg-blue-600 text-white hover:bg-blue-700"
              >
                {profileSaving ? "Menyimpan..." : "Simpan Profil"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={passwordOpen} onOpenChange={setPasswordOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ganti Password</DialogTitle>
            <DialogDescription>
              Masukkan password saat ini dan password baru minimal 6 karakter.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleChangePassword} className="space-y-4 py-1">
            {passwordFeedback && (
              <Alert
                variant={passwordFeedback.type === "error" ? "destructive" : "default"}
                className={
                  passwordFeedback.type === "error"
                    ? "border-rose-200 bg-rose-50 text-rose-800"
                    : "border-emerald-200 bg-emerald-50 text-emerald-800"
                }
              >
                {passwordFeedback.type === "error" ? (
                  <AlertCircle className="size-4" />
                ) : (
                  <CheckCircle2 className="size-4 text-emerald-600" />
                )}
                <AlertDescription>{passwordFeedback.message}</AlertDescription>
              </Alert>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="current-password">Password Saat Ini</Label>
              <Input
                id="current-password"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-password">Password Baru</Label>
              <Input
                id="new-password"
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirm-password">Konfirmasi Password Baru</Label>
              <Input
                id="confirm-password"
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setPasswordOpen(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={passwordSaving}
                className="bg-blue-600 text-white hover:bg-blue-700"
              >
                {passwordSaving ? "Memperbarui..." : "Simpan Password"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
