import { Suspense } from "react";
import { AdminOnly } from "@/components/admin-only";
import { ProductEditor } from "@/components/product-editor";
import { Spinner } from "@/components/ui";

export default function EditProductPage() {
  return (
    <AdminOnly>
      {/* useParams se suspende durante el prerender (Cache Components). */}
      <Suspense fallback={<Spinner label="Cargando producto…" />}>
        <ProductEditor />
      </Suspense>
    </AdminOnly>
  );
}
