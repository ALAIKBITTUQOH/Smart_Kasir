import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/shared/app-shell";
import { getAuthenticatedUser } from "@/lib/auth";

async function AuthenticatedAppShell({ children }: { children: ReactNode }) {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login");
  }

  return (
    <AppShell
      currentUser={{
        id: user.id,
        name: user.name,
        username: user.username,
        role: user.role,
      }}
    >
      {children}
    </AppShell>
  );
}

export default function AppGroupLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
          Memuat sesi SmartKasir...
        </div>
      }
    >
      <AuthenticatedAppShell>{children}</AuthenticatedAppShell>
    </Suspense>
  );
}
