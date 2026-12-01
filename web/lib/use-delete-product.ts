"use client";

import { useCallback, useState } from "react";
import { api, ApiError, describeError } from "./api";
import type { Product } from "./types";

export interface DeleteOutcome {
  /** true si la API respondió 404: otro usuario ya lo había eliminado (F-04). */
  alreadyDeleted: boolean;
}

/**
 * Flujo de eliminación con confirmación (HU-02 #8): pedir → confirmar → DELETE /products/:id.
 * Lo comparten el listado y el detalle. Un 404 también cuenta como eliminado: el producto ya
 * no existe, así que debe desaparecer del listado (F-04).
 */
export function useDeleteProduct(
  onDeleted: (product: Product, outcome: DeleteOutcome) => void,
) {
  const [target, setTarget] = useState<Product | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const request = useCallback((product: Product) => {
    setError(null);
    setTarget(product);
  }, []);

  const cancel = useCallback(() => setTarget(null), []);

  const confirm = useCallback(async () => {
    if (!target) return;
    setBusy(true);
    try {
      await api.deleteProduct(target.id);
      setTarget(null);
      onDeleted(target, { alreadyDeleted: false });
    } catch (err) {
      setTarget(null);
      if (err instanceof ApiError && err.isNotFound) {
        onDeleted(target, { alreadyDeleted: true });
      } else {
        setError(describeError(err));
      }
    } finally {
      setBusy(false);
    }
  }, [target, onDeleted]);

  return { target, busy, error, request, cancel, confirm };
}
