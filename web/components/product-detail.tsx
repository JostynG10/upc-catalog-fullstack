"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Alert, buttonStyles, Spinner } from "@/components/ui";
import { api, ApiError, describeError } from "@/lib/api";
import { setFlash } from "@/lib/flash";
import { formatUtc } from "@/lib/format";
import type { Product } from "@/lib/types";
import { useDeleteProduct, type DeleteOutcome } from "@/lib/use-delete-product";
import { useSession } from "@/lib/use-session";

type LoadState =
  | { status: "loading" }
  | { status: "not-found" }
  | { status: "error"; message: string }
  | { status: "success"; product: Product };

/** Id de la URL como entero positivo, o null si no es válido. */
export function useProductIdParam(): number | null {
  const { id } = useParams<{ id: string }>();
  return /^\d+$/.test(id) && Number(id) > 0 ? Number(id) : null;
}

/** HU-02 #2 / HU-04 #2: detalle completo de un producto. */
export function ProductDetail() {
  const router = useRouter();
  const id = useProductIdParam();
  const { isAdmin } = useSession();
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    if (id === null) return;
    let active = true;
    api.getProduct(id).then(
      (product) => active && setState({ status: "success", product }),
      (error: unknown) => {
        if (!active) return;
        setState(
          error instanceof ApiError && error.isNotFound
            ? { status: "not-found" }
            : { status: "error", message: describeError(error) },
        );
      },
    );
    return () => {
      active = false;
    };
  }, [id]);

  const onDeleted = useCallback(
    (product: Product, { alreadyDeleted }: DeleteOutcome) => {
      setFlash(
        alreadyDeleted
          ? `El producto ${product.upcCode} ya había sido eliminado.`
          : `Producto ${product.upcCode} eliminado.`,
      );
      router.push("/products");
    },
    [router],
  );
  const deletion = useDeleteProduct(onDeleted);

  const current: LoadState = id === null ? { status: "not-found" } : state;

  return (
    <div className="space-y-4">
      <Link href="/products" className={buttonStyles.link}>
        ← Volver al listado
      </Link>

      {current.status === "loading" && <Spinner label="Cargando producto…" />}
      {current.status === "not-found" && (
        <Alert tone="warning">
          El producto solicitado no existe (puede que se haya eliminado).
        </Alert>
      )}
      {current.status === "error" && (
        <Alert tone="error">{current.message}</Alert>
      )}
      {deletion.error && <Alert tone="error">{deletion.error}</Alert>}

      {current.status === "success" && (
        <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="font-mono text-sm text-slate-500">
                {current.product.upcCode}
              </p>
              <h1 className="text-2xl font-semibold">
                {current.product.upcDescription ?? (
                  <span className="italic text-slate-500">Sin descripción</span>
                )}
              </h1>
            </div>
            {/* HU-04 #3: el manager no ve editar ni eliminar. */}
            {isAdmin && (
              <div className="flex gap-3">
                <Link
                  href={`/products/${current.product.id}/edit`}
                  className={buttonStyles.secondary}
                >
                  Editar
                </Link>
                <button
                  type="button"
                  onClick={() => deletion.request(current.product)}
                  className={buttonStyles.danger}
                >
                  Eliminar
                </button>
              </div>
            )}
          </div>

          <dl className="mt-6 grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
            <Field label="Id">{current.product.id}</Field>
            <Field label="UPC" mono>
              {current.product.upcCode}
            </Field>
            <Field label="Categoría">{current.product.categoryCode}</Field>
            <Field label="Subcategoría">
              {current.product.subCategoryCode}
            </Field>
            <Field label="Fecha de alta" mono>
              {formatUtc(current.product.dateAdded)}
            </Field>
            <Field label="Dado de alta por">{current.product.addedBy}</Field>
            <Field label="Fecha de modificación" mono>
              {formatUtc(current.product.updatedDate)}
            </Field>
            <Field label="Modificado por">{current.product.modifiedBy}</Field>
            <Field label="Id en el archivo de origen (CSV)">
              {current.product.sourceId ?? "— (creado desde la aplicación)"}
            </Field>
          </dl>
        </div>
      )}

      <ConfirmDialog
        open={deletion.target !== null}
        title="Eliminar producto"
        confirmLabel="Eliminar"
        busy={deletion.busy}
        onConfirm={deletion.confirm}
        onCancel={deletion.cancel}
      >
        ¿Seguro que deseas eliminar el producto{" "}
        <strong className="font-mono">{deletion.target?.upcCode}</strong>? Esta
        acción no se puede deshacer.
      </ConfirmDialog>
    </div>
  );
}

function Field({
  label,
  mono = false,
  children,
}: {
  label: string;
  mono?: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </dt>
      <dd className={`mt-1 text-sm ${mono ? "font-mono" : ""}`}>{children}</dd>
    </div>
  );
}
