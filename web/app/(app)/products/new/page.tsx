import Link from "next/link";
import { AdminOnly } from "@/components/admin-only";
import { ProductForm } from "@/components/product-form";
import { buttonStyles } from "@/components/ui";

export default function NewProductPage() {
  return (
    <div className="space-y-4">
      <Link href="/products" className={buttonStyles.link}>
        ← Volver al listado
      </Link>
      <h1 className="text-2xl font-semibold">Nuevo producto</h1>
      <AdminOnly>
        <ProductForm />
      </AdminOnly>
    </div>
  );
}
