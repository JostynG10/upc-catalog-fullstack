"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Alert, buttonStyles, Spinner } from "@/components/ui";
import { api, describeError } from "@/lib/api";
import { takeFlash } from "@/lib/flash";
import { formatUtc } from "@/lib/format";
import type { Product } from "@/lib/types";
import { useDeleteProduct, type DeleteOutcome } from "@/lib/use-delete-product";
import { useSession } from "@/lib/use-session";

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; products: Product[] };

/** HU-02 #1 / HU-04 #1: listado de todos los productos del catálogo. */
export default function ProductsPage() {
  const { isAdmin } = useSession();
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api.listProducts().then(
      (products) => active && setState({ status: "success", products }),
      (error: unknown) =>
        active && setState({ status: "error", message: describeError(error) }),
    );
    return () => {
      active = false;
    };
  }, [reloadKey]);

  // Confirmación que deja el formulario al guardar (HU-02 #7).
  useEffect(() => {
    const message = takeFlash();
    if (message) queueMicrotask(() => setNotice(message));
  }, []);

  const onDeleted = useCallback(
    (deleted: Product, { alreadyDeleted }: DeleteOutcome) => {
      setState((current) =>
        current.status === "success"
          ? {
              status: "success",
              products: current.products.filter((p) => p.id !== deleted.id),
            }
          : current,
      );
      const label = `${deleted.upcCode}${deleted.upcDescription ? ` (${deleted.upcDescription})` : ""}`;
      setNotice(
        alreadyDeleted
          ? `El producto ${label} ya había sido eliminado; se quitó del listado.`
          : `Producto ${label} eliminado.`,
      );
    },
    [],
  );
  const deletion = useDeleteProduct(onDeleted);

  const filtered = useMemo(() => {
    if (state.status !== "success") return [];
    const term = query.trim().toLowerCase();
    if (!term) return state.products;
    return state.products.filter((product) =>
      [
        product.upcCode,
        product.upcDescription ?? "",
        product.categoryCode,
        product.subCategoryCode,
      ].some((value) => value.toLowerCase().includes(term)),
    );
  }, [state, query]);

  // UX-01: el título, la búsqueda y los avisos quedan fijos; solo se desplazan las filas.
  return (
    <div className="flex h-full flex-col gap-4">
      <div className="flex shrink-0 flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Productos</h1>
          <p className="text-sm text-slate-500">
            {state.status === "success"
              ? `${state.products.length} productos en el catálogo`
              : "Catálogo de productos UPC"}
          </p>
        </div>
        {/* F-05: en pantallas angostas la búsqueda ocupa el ancho y el botón pasa debajo. */}
        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar por UPC, descripción o código…"
            aria-label="Buscar productos"
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm sm:w-72"
          />
          {/* HU-04 #3: el manager no ve la opción de crear. */}
          {isAdmin && (
            <Link href="/products/new" className={buttonStyles.primary}>
              Nuevo producto
            </Link>
          )}
        </div>
      </div>

      {notice && <Alert tone="success">{notice}</Alert>}
      {deletion.error && <Alert tone="error">{deletion.error}</Alert>}

      {state.status === "loading" && <Spinner label="Cargando productos…" />}

      {state.status === "error" && (
        <Alert tone="error">
          <p>{state.message}</p>
          <button
            type="button"
            onClick={() => {
              setState({ status: "loading" });
              setReloadKey((key) => key + 1);
            }}
            className={`${buttonStyles.link} mt-2`}
          >
            Reintentar
          </button>
        </Alert>
      )}

      {state.status === "success" && (
        <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            {/* Encabezado fijo al desplazar las filas; el fondo y el z-index evitan que se vean por detrás. */}
            <thead className="sticky top-0 z-10 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 shadow-[inset_0_-1px_0_var(--color-slate-200)] [&_th]:bg-slate-50">
              <tr>
                <th className="px-4 py-3">Descripción</th>
                <th className="px-4 py-3">UPC</th>
                <th className="px-4 py-3">Categoría</th>
                <th className="px-4 py-3">Subcategoría</th>
                <th className="px-4 py-3">Fecha de alta</th>
                <th className="px-4 py-3">Fecha de modificación</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((product) => (
                <tr key={product.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2">
                    {product.upcDescription ?? (
                      <span className="italic text-slate-500">
                        Sin descripción
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2 font-mono">{product.upcCode}</td>
                  <td className="px-4 py-2">{product.categoryCode}</td>
                  <td className="px-4 py-2">{product.subCategoryCode}</td>
                  <td className="whitespace-nowrap px-4 py-2 font-mono text-xs">
                    {formatUtc(product.dateAdded)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2 font-mono text-xs">
                    {formatUtc(product.updatedDate)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2 text-right">
                    <div className="flex justify-end gap-3">
                      {/* F-08: el nombre accesible indica a qué producto se refiere cada acción. */}
                      <Link
                        href={`/products/${product.id}`}
                        aria-label={`Ver producto ${product.upcCode}`}
                        className={buttonStyles.link}
                      >
                        Ver
                      </Link>
                      {isAdmin && (
                        <>
                          <Link
                            href={`/products/${product.id}/edit`}
                            aria-label={`Editar producto ${product.upcCode}`}
                            className={buttonStyles.link}
                          >
                            Editar
                          </Link>
                          <button
                            type="button"
                            onClick={() => deletion.request(product)}
                            aria-label={`Eliminar producto ${product.upcCode}`}
                            className={buttonStyles.linkDanger}
                          >
                            Eliminar
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    {state.products.length === 0
                      ? "El catálogo está vacío. Ejecuta la carga inicial (npm run seed)."
                      : "Ningún producto coincide con la búsqueda."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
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
        <strong className="font-mono">{deletion.target?.upcCode}</strong>
        {deletion.target?.upcDescription
          ? ` (${deletion.target.upcDescription})`
          : ""}
        ? Esta acción no se puede deshacer.
      </ConfirmDialog>
    </div>
  );
}
