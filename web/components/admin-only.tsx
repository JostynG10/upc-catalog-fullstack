"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Alert, buttonStyles } from "@/components/ui";
import { useSession } from "@/lib/use-session";

/**
 * Pantallas de escritura: un manager que llegue por URL ve un aviso en lugar del formulario.
 * Es solo UX; si de todos modos enviara la petición, la API respondería 403 (HU-04 #4).
 */
export function AdminOnly({ children }: { children: ReactNode }) {
  const { isAdmin } = useSession();
  if (isAdmin) return children;
  return (
    <div className="space-y-4">
      <Alert tone="warning">
        Tu rol solo permite consultar productos. No tienes permisos para crear,
        editar ni eliminar.
      </Alert>
      <Link href="/products" className={buttonStyles.link}>
        ← Volver al listado
      </Link>
    </div>
  );
}
