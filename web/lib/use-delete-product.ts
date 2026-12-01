"use client";

import { useCallback, useState } from "react";
import { api, describeError } from "./api";
import type { Product } from "./types";

/**
 * Flujo de eliminación con confirmación (HU-02 #8): pedir → confirmar → DELETE /products/:id.
 * Lo comparten el listado y el detalle.
 */
export function useDeleteProduct(onDeleted: (product: Product) => void) {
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
      onDeleted(target);
    } catch (err) {
      setTarget(null);
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  }, [target, onDeleted]);

  return { target, busy, error, request, cancel, confirm };
}
