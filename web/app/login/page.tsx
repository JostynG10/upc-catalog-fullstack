import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata = { title: "Iniciar sesión · Catálogo UPC" };

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-sm">
        <h1 className="mb-1 text-2xl font-semibold">Catálogo de Productos UPC</h1>
        <p className="mb-6 text-sm text-slate-500">
          Inicia sesión para consultar y administrar el catálogo.
        </p>
        {/* useSearchParams (aviso de sesión expirada) requiere un límite de Suspense. */}
        <Suspense fallback={null}>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}
