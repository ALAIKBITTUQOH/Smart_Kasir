export type UserRole = "ADMIN" | "CASHIER";

export type Permission =
  | "pos:sell"
  | "pos:shift_manage"
  | "pos:void_sale"
  | "pos:reprint_receipt"
  | "products:read"
  | "products:write"
  | "categories:write"
  | "inventory:read"
  | "inventory:adjust"
  | "suppliers:write"
  | "purchases:write"
  | "transactions:read_all"
  | "credit:collect"
  | "reports:read"
  | "users:manage"
  | "settings:manage";

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  ADMIN: [
    "pos:sell",
    "pos:shift_manage",
    "pos:void_sale",
    "pos:reprint_receipt",
    "products:read",
    "products:write",
    "categories:write",
    "inventory:read",
    "inventory:adjust",
    "suppliers:write",
    "purchases:write",
    "transactions:read_all",
    "credit:collect",
    "reports:read",
    "users:manage",
    "settings:manage",
  ],
  CASHIER: [
    "pos:sell",
    "pos:shift_manage",
    "pos:reprint_receipt",
    "products:read",
    "credit:collect",
  ],
};

export const ADMIN_ONLY_PATHS = [
  "/products",
  "/categories",
  "/inventory",
  "/suppliers",
  "/purchases",
  "/reports",
  "/users",
  "/settings",
];

export const PROTECTED_PAGE_PATHS = [
  "/dashboard",
  "/pos",
  "/transactions",
  "/receipts",
  ...ADMIN_ONLY_PATHS,
];

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function canAccessRoute(role: UserRole, pathname: string): boolean {
  if (role === "ADMIN") return true;
  return !ADMIN_ONLY_PATHS.some(
    (prefix) => pathname === prefix || pathname.startsWith(prefix + "/")
  );
}
