import { ProtectedShell } from "@/components/protected-shell";

/** Grupo de rutas que requieren sesión: /products y sus subpantallas. */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return <ProtectedShell>{children}</ProtectedShell>;
}
