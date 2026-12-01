import type { ReactNode } from "react";

/** Piezas de UI reutilizables (Tailwind), sin dependencias externas. */

type AlertTone = "error" | "success" | "info" | "warning";

const alertStyles: Record<AlertTone, string> = {
  error: "border-red-200 bg-red-50 text-red-800",
  success: "border-emerald-200 bg-emerald-50 text-emerald-800",
  info: "border-sky-200 bg-sky-50 text-sky-800",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
};

export function Alert({
  tone,
  children,
}: {
  tone: AlertTone;
  children: ReactNode;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-md border px-4 py-3 text-sm ${alertStyles[tone]}`}
    >
      {children}
    </div>
  );
}

export function Spinner({ label = "Cargando…" }: { label?: string }) {
  return (
    <div
      role="status"
      className="flex items-center gap-3 py-10 text-sm text-slate-500"
    >
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-slate-700" />
      {label}
    </div>
  );
}

export const buttonStyles = {
  primary:
    "inline-flex items-center justify-center rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50",
  secondary:
    "inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50",
  danger:
    "inline-flex items-center justify-center rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50",
  link: "text-sm font-medium text-slate-700 underline-offset-2 hover:underline",
  linkDanger:
    "text-sm font-medium text-red-600 underline-offset-2 hover:underline",
};

export function RoleBadge({ role }: { role: string }) {
  const style =
    role === "admin"
      ? "bg-indigo-100 text-indigo-800"
      : "bg-slate-200 text-slate-700";
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${style}`}>
      {role}
    </span>
  );
}
