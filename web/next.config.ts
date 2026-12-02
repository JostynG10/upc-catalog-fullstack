import path from "node:path";
import { loadEnvConfig } from "@next/env";
import type { NextConfig } from "next";

// Un solo .env para todo el proyecto: se carga el de la raíz del repositorio.
loadEnvConfig(path.resolve(process.cwd(), ".."));

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

/*
 * F-01: cabeceras de seguridad. Defensa en profundidad para D13 (token en localStorage).
 * - frame-ancestors 'none' + X-Frame-Options: DENY → nadie puede cargar la app en un iframe
 *   ajeno (clickjacking sobre "Eliminar").
 * - connect-src 'self' + la API → el JS solo puede hablar con el propio front y con la API
 *   (si un script inyectado leyera el token, no podría enviarlo a otro dominio con fetch).
 *   'self' incluye el websocket de la recarga en caliente de `next dev` (mismo origen).
 * - object-src 'none' y base-uri 'self'.
 * - script-src NO se restringe: exigiría nonces con proxy.ts; sería el siguiente paso.
 */
const contentSecurityPolicy = [
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  `connect-src 'self' ${API_URL}`,
].join("; ");

/*
 * Sin cacheComponents ni partialPrefetching (venían activados por create-next-app): esta app
 * obtiene todos sus datos en el navegador con el token del usuario (localStorage), así que no
 * hay trabajo de servidor que cachear con `use cache`. Ver ia/decisiones.md (I29).
 */
const nextConfig: NextConfig = {
  // F-01: no delatar el framework (X-Powered-By: Next.js).
  poweredByHeader: false,
  // Se expone explícitamente para que quede incrustado en el bundle del cliente.
  env: {
    NEXT_PUBLIC_API_URL: API_URL,
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
