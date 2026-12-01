"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { buttonStyles, RoleBadge, Spinner } from "@/components/ui";
import { clearToken, getToken, takeSessionExpired } from "@/lib/session";
import { useSession } from "@/lib/use-session";

/**
 * Marco de las pantallas protegidas: exige sesión (si no hay, o expiró, vuelve al login)
 * y muestra el usuario, su rol y el botón de cerrar sesión.
 * Es solo UX: la protección real está en la API (JWT + roles en cada endpoint).
 */
export function ProtectedShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { user, ready, logout } = useSession();

  useEffect(() => {
    if (ready && !user) {
      // F-03: si hay un token guardado pero no da un usuario válido (caducado o mal formado),
      // se borra y se marca como expirado, para mostrar el mismo aviso que con un 401.
      if (getToken()) clearToken({ expired: true });
      router.replace(takeSessionExpired() ? "/login?reason=expired" : "/login");
    }
  }, [ready, user, router]);

  if (!ready || !user) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4">
        <Spinner label="Verificando sesión…" />
      </div>
    );
  }

  return (
    <>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/products" className="font-semibold text-slate-900">
            Catálogo UPC
          </Link>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-slate-600 sm:inline">
              {user.username}
            </span>
            <RoleBadge role={user.role} />
            <button
              type="button"
              onClick={() => {
                logout();
                router.replace("/login");
              }}
              className={buttonStyles.secondary}
            >
              Cerrar sesión
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        {children}
      </main>
    </>
  );
}
