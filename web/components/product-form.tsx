"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Alert, buttonStyles } from "@/components/ui";
import { api, ApiError, describeError } from "@/lib/api";
import { setFlash } from "@/lib/flash";
import { formatUtc } from "@/lib/format";
import type { Category, Product, ProductInput, Subcategory } from "@/lib/types";
import { useSession } from "@/lib/use-session";

type FieldName = keyof ProductInput;
type FieldErrors = Partial<Record<FieldName, string>>;

interface FormValues {
  upcCode: string;
  upcDescription: string;
  categoryCode: string;
  subCategoryCode: string;
}

const UPC_REGEX = /^\d{12}$/;

const inputClass =
  "mt-1 block w-full rounded-md border bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 disabled:bg-slate-100";
const okBorder = "border-slate-300 focus:border-slate-500 focus:ring-slate-500";
const errorBorder = "border-red-400 focus:border-red-500 focus:ring-red-500";

/**
 * Validación en el front (HU-02 #4). Es ayuda de UX: la API valida lo mismo y responde 400.
 * El chequeo de UPC duplicado usa el listado ya cargado (D10): avisa rápido, pero la garantía
 * real es la restricción UNIQUE de la BD (409), que cubre las condiciones de carrera.
 */
function validate(
  values: FormValues,
  existing: Product[] | null,
  currentId?: number,
): FieldErrors {
  const errors: FieldErrors = {};
  const upc = values.upcCode.trim();
  if (!upc) errors.upcCode = "upcCode es obligatorio";
  else if (!UPC_REGEX.test(upc)) {
    errors.upcCode = "upcCode debe tener exactamente 12 dígitos numéricos";
  } else if (existing?.some((p) => p.upcCode === upc && p.id !== currentId)) {
    errors.upcCode = `El UpcCode ${upc} ya existe en el catálogo`;
  }
  if (values.upcDescription.trim().length > 255) {
    errors.upcDescription = "upcDescription admite como máximo 255 caracteres";
  }
  if (!values.categoryCode) errors.categoryCode = "categoryCode es obligatorio";
  if (!values.subCategoryCode) {
    errors.subCategoryCode = "subCategoryCode es obligatorio";
  }
  return errors;
}

interface ProductFormProps {
  /** Producto a editar; sin él, el formulario crea uno nuevo. */
  product?: Product;
}

export function ProductForm({ product }: ProductFormProps) {
  const router = useRouter();
  const { user } = useSession();
  const isEdit = product !== undefined;

  const [values, setValues] = useState<FormValues>({
    upcCode: product?.upcCode ?? "",
    upcDescription: product?.upcDescription ?? "",
    categoryCode: product?.categoryCode ?? "",
    subCategoryCode: product?.subCategoryCode ?? "",
  });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [categories, setCategories] = useState<Category[] | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [existing, setExisting] = useState<Product[] | null>(null);
  // Subcategorías de la última categoría consultada (se recargan al cambiarla, HU-E3).
  const [subcategories, setSubcategories] = useState<{
    categoryCode: string;
    items: Subcategory[];
  } | null>(null);

  useEffect(() => {
    let active = true;
    api.listCategories().then(
      (items) => active && setCategories(items),
      (error: unknown) => active && setCatalogError(describeError(error)),
    );
    // Listado para el aviso rápido de UPC duplicado (D10). Si falla, la API igual responde 409.
    api.listProducts().then(
      (items) => active && setExisting(items),
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!values.categoryCode) return;
    let active = true;
    const categoryCode = values.categoryCode;
    api.listSubcategories(categoryCode).then(
      (items) => active && setSubcategories({ categoryCode, items }),
      (error: unknown) => active && setCatalogError(describeError(error)),
    );
    return () => {
      active = false;
    };
  }, [values.categoryCode]);

  const subcategoryOptions =
    subcategories?.categoryCode === values.categoryCode
      ? subcategories.items
      : null;
  const loadingSubcategories =
    values.categoryCode !== "" && subcategoryOptions === null;

  function update(field: keyof FormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
  }

  function changeCategory(categoryCode: string) {
    // HU-E3: al cambiar la categoría se limpia la subcategoría elegida.
    setValues((current) => ({ ...current, categoryCode, subCategoryCode: "" }));
    setFieldErrors((current) => ({
      ...current,
      categoryCode: undefined,
      subCategoryCode: undefined,
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const errors = validate(values, existing, product?.id);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const input: ProductInput = {
      upcCode: values.upcCode.trim(),
      upcDescription: values.upcDescription.trim() || null,
      categoryCode: values.categoryCode,
      subCategoryCode: values.subCategoryCode,
    };

    setSubmitting(true);
    try {
      const saved = isEdit
        ? await api.updateProduct(product.id, input)
        : await api.createProduct(input);
      setFlash(
        `Producto ${saved.upcCode} ${isEdit ? "actualizado" : "creado"} correctamente.`,
      );
      router.push("/products");
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fieldErrors).length) {
        setFieldErrors(error.fieldErrors as FieldErrors);
      }
      setFormError(describeError(error));
      setSubmitting(false);
    }
  }

  const borderFor = (field: FieldName) =>
    fieldErrors[field] ? errorBorder : okBorder;

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-6 rounded-lg border border-slate-200 bg-white p-6 shadow-sm"
    >
      {formError && <Alert tone="error">{formError}</Alert>}
      {catalogError && <Alert tone="error">{catalogError}</Alert>}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <FormField label="UPC *" error={fieldErrors.upcCode}>
          <input
            name="upcCode"
            inputMode="numeric"
            maxLength={14}
            value={values.upcCode}
            onChange={(event) => update("upcCode", event.target.value)}
            placeholder="12 dígitos, p. ej. 010433218194"
            className={`${inputClass} ${borderFor("upcCode")} font-mono`}
            aria-invalid={Boolean(fieldErrors.upcCode)}
          />
        </FormField>

        <FormField label="Descripción (UpcDescription)" error={fieldErrors.upcDescription}>
          <input
            name="upcDescription"
            value={values.upcDescription}
            onChange={(event) => update("upcDescription", event.target.value)}
            placeholder="Opcional"
            className={`${inputClass} ${borderFor("upcDescription")}`}
            aria-invalid={Boolean(fieldErrors.upcDescription)}
          />
        </FormField>

        <FormField label="Categoría *" error={fieldErrors.categoryCode}>
          <select
            name="categoryCode"
            value={values.categoryCode}
            onChange={(event) => changeCategory(event.target.value)}
            disabled={categories === null}
            className={`${inputClass} ${borderFor("categoryCode")}`}
            aria-invalid={Boolean(fieldErrors.categoryCode)}
          >
            <option value="">
              {categories === null ? "Cargando…" : "Selecciona una categoría"}
            </option>
            {categories?.map((category) => (
              <option key={category.code} value={category.code}>
                {category.name ? `${category.code} · ${category.name}` : category.code}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="Subcategoría *" error={fieldErrors.subCategoryCode}>
          <select
            name="subCategoryCode"
            value={values.subCategoryCode}
            onChange={(event) => update("subCategoryCode", event.target.value)}
            disabled={!values.categoryCode || loadingSubcategories}
            className={`${inputClass} ${borderFor("subCategoryCode")}`}
            aria-invalid={Boolean(fieldErrors.subCategoryCode)}
          >
            <option value="">
              {!values.categoryCode
                ? "Primero elige una categoría"
                : loadingSubcategories
                  ? "Cargando…"
                  : "Selecciona una subcategoría"}
            </option>
            {subcategoryOptions?.map((subcategory) => (
              <option key={subcategory.code} value={subcategory.code}>
                {subcategory.name
                  ? `${subcategory.code} · ${subcategory.name}`
                  : subcategory.code}
              </option>
            ))}
          </select>
        </FormField>
      </div>

      {/* D11: la auditoría la asigna el servidor; aquí solo se muestra. */}
      <fieldset className="rounded-md border border-slate-200 bg-slate-50 p-4">
        <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Auditoría (la asigna el servidor al guardar)
        </legend>
        <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <ReadOnly label="Fecha de alta">
            {product ? formatUtc(product.dateAdded) : "Se asignará al guardar"}
          </ReadOnly>
          <ReadOnly label="Dado de alta por">
            {product ? product.addedBy : (user?.username ?? "—")}
          </ReadOnly>
          <ReadOnly label="Fecha de modificación">
            {product
              ? `${formatUtc(product.updatedDate)} → se actualizará al guardar`
              : "Se asignará al guardar"}
          </ReadOnly>
          <ReadOnly label="Modificado por">{user?.username ?? "—"}</ReadOnly>
        </dl>
      </fieldset>

      <div className="flex justify-end gap-3">
        <Link
          href={product ? `/products/${product.id}` : "/products"}
          className={buttonStyles.secondary}
        >
          Cancelar
        </Link>
        <button type="submit" disabled={submitting} className={buttonStyles.primary}>
          {submitting ? "Guardando…" : isEdit ? "Guardar cambios" : "Crear producto"}
        </button>
      </div>
    </form>
  );
}

function FormField({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      {children}
      {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
    </label>
  );
}

function ReadOnly({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="font-mono text-xs text-slate-800">{children}</dd>
    </div>
  );
}
