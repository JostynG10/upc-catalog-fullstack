import { Suspense } from "react";
import { ProductDetail } from "@/components/product-detail";
import { Spinner } from "@/components/ui";

/**
 * Con Cache Components, leer el parámetro dinámico (useParams) se suspende durante el
 * prerender: el límite de Suspense permite servir el marco estático y completar en el cliente.
 */
export default function ProductDetailPage() {
  return (
    <Suspense fallback={<Spinner label="Cargando producto…" />}>
      <ProductDetail />
    </Suspense>
  );
}
