import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Catálogo de Productos UPC",
  description: "Administración del catálogo de productos identificados por UPC",
};

// Fuentes del sistema (sin next/font/google) para que el build no dependa de internet.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
