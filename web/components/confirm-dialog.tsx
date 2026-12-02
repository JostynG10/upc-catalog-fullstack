"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { buttonStyles } from "@/components/ui";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Diálogo de confirmación accesible (F-02) con el <dialog> nativo y showModal():
 * el navegador vuelve inerte el fondo, atrapa el foco dentro y lo pinta en la top layer.
 * - Al abrir, el foco va a "Cancelar" (la opción segura); al cerrar, vuelve al elemento
 *   que lo abrió (p. ej. el botón "Eliminar" de la fila).
 * - Escape cancela (evento `cancel`), salvo mientras la acción está en curso (`busy`).
 * - El efecto del foco depende solo de `open`: al confirmar no se reenfoca un botón
 *   deshabilitado y el foco no se pierde.
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      returnFocusRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      dialog.showModal();
      cancelRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
      // Si el elemento que lo abrió ya no existe (p. ej. la fila eliminada), no hace nada.
      returnFocusRef.current?.focus();
      returnFocusRef.current = null;
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      role="alertdialog"
      aria-labelledby="confirm-dialog-title"
      onCancel={(event) => {
        // Escape: el cierre lo controla el estado `open` del padre, no el navegador.
        event.preventDefault();
        if (!busy) onCancel();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg bg-white p-6 shadow-xl backdrop:bg-slate-900/40"
    >
      <h2 id="confirm-dialog-title" className="text-lg font-semibold">
        {title}
      </h2>
      <div className="mt-2 text-sm text-slate-600">{children}</div>
      <div className="mt-6 flex justify-end gap-3">
        <button
          ref={cancelRef}
          type="button"
          onClick={onCancel}
          disabled={busy}
          className={buttonStyles.secondary}
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className={buttonStyles.danger}
        >
          {busy ? "Procesando…" : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
