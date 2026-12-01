import path from "node:path";
import { loadEnvConfig } from "@next/env";
import type { NextConfig } from "next";

// Un solo .env para todo el proyecto: se carga el de la raíz del repositorio.
loadEnvConfig(path.resolve(process.cwd(), ".."));

/*
 * Sin cacheComponents ni partialPrefetching (venían activados por create-next-app): esta app
 * obtiene todos sus datos en el navegador con el token del usuario (localStorage), así que no
 * hay trabajo de servidor que cachear con `use cache`. Ver ia/decisiones.md (I29).
 */
const nextConfig: NextConfig = {
  // Se expone explícitamente para que quede incrustado en el bundle del cliente.
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000",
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
