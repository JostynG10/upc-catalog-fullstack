"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ProductForm } from "@/components/product-form";
import { useProductIdParam } from "@/components/product-detail";
import { Alert, buttonStyles, Spinner } from "@/components/ui";
import { api, ApiError, describeError } from "@/lib/api";
import type { Product } from "@/lib/types";

type LoadState =
  | { status: "loading" }
  | { status: "not-found" }
  | { status: "error"; message: string }
  | { status: "success"; product: Product };

/** Carga el producto de la URL y muestra el formulario de edición. */
export function ProductEditor() {
  const id = useProductIdParam();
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

  const current: LoadState = id === null ? { status: "not-found" } : state;

  return (
    <div className="space-y-4">
      <Link
        href={id === null ? "/products" : `/products/${id}`}
        className={buttonStyles.link}
      >
        ← Volver
      </Link>
      <h1 className="text-2xl font-semibold">Editar producto</h1>
      {current.status === "loading" && <Spinner label="Cargando producto…" />}
      {current.status === "not-found" && (
        <Alert tone="warning">El producto que intentas editar no existe.</Alert>
      )}
      {current.status === "error" && (
        <Alert tone="error">{current.message}</Alert>
      )}
      {current.status === "success" && (
        <ProductForm product={current.product} />
      )}
    </div>
  );
}
