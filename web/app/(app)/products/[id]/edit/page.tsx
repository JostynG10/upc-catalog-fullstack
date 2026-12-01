import { AdminOnly } from "@/components/admin-only";
import { ProductEditor } from "@/components/product-editor";

export default function EditProductPage() {
  return (
    <AdminOnly>
      <ProductEditor />
    </AdminOnly>
  );
}
