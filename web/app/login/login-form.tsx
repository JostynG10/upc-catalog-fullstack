"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Alert, buttonStyles } from "@/components/ui";
import { describeError } from "@/lib/api";
import { useSession } from "@/lib/use-session";

const inputClass =
  "mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, ready, login } = useSession();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Con una sesión válida no tiene sentido ver el login.
  useEffect(() => {
    if (ready && user) router.replace("/products");
  }, [ready, user, router]);

  const expired = searchParams.get("reason") === "expired";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!username.trim() || !password) {
      setError("Ingresa el usuario y la contraseña.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await login(username.trim(), password);
      router.replace("/products");
    } catch (err) {
      setError(describeError(err));
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-4 rounded-lg border border-slate-200 bg-white p-6 shadow-sm"
    >
      {expired && !error && (
        <Alert tone="warning">
          Tu sesión expiró o no es válida. Inicia sesión de nuevo.
        </Alert>
      )}
      {error && <Alert tone="error">{error}</Alert>}

      <label className="block text-sm font-medium text-slate-700">
        Usuario
        <input
          type="email"
          name="username"
          autoComplete="username"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          className={inputClass}
          placeholder="admin@prueba.local"
          autoFocus
        />
      </label>

      <label className="block text-sm font-medium text-slate-700">
        Contraseña
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className={inputClass}
        />
      </label>

      <button
        type="submit"
        disabled={submitting}
        className={`${buttonStyles.primary} w-full`}
      >
        {submitting ? "Ingresando…" : "Iniciar sesión"}
      </button>
    </form>
  );
}
