# Bitácora de trabajo

Horas en hora Colombia (UTC-5). Entrada más reciente al final.

---

## 2026-12-01 11:19–11:50 · Análisis previo (claude.ai)
- **Hecho:** análisis del PDF y del CSV → `ia/planes/00-analisis-inicial.md` (D1–D14) y `ia/prompts/00-chat-analisis.md`.
- **Siguiente paso:** arrancar la implementación con Claude Code.

## 2026-12-01 12:10–12:25 · F0 · Lectura, plan y documentación base
- **Hecho:** lectura de todo el material. Verifiqué los conteos del CSV (108/11/1, 5 categorías, 17 subcategorías). Escribí el plan `ia/planes/01-plan-implementacion.md`; el candidato lo aprobó. Creé `.gitignore`, `.env`, `AGENTS.md`, `CLAUDE.md`, `ia/README.md`, `ia/decisiones.md`, `ia/prompts/01-arranque.md` y el README raíz provisional.
- **Problemas:** el prompt decía `ia/plans/`, pero la carpeta (y el PDF) usan `ia/planes/` → se usa `planes` (decisión I1).
- **Commit:** `chore: estructura inicial del repositorio y documentación de IA`
- **Siguiente paso:** crear `api/` con Nest CLI.

## 2026-12-01 12:25–12:40 · F0 · Scaffold de la API
- **Hecho:** `api/` con `@nestjs/cli@11` (NestJS 11.x, TypeScript 5.7, Jest 30). `npm run build` OK; `npm test` 1/1 OK.
- **Problemas:** la CLI `latest` generó NestJS 12 (ESM + Vitest + telemetría `@nestjs/observe`) y la instalación de dependencias falló. Se descartó y se regeneró con v11 (decisión I2).
- **Commit:** `chore(api): crear proyecto NestJS 11`
- **Siguiente paso:** commit de `web/` (Next.js 16) y levantar Postgres.

## 2026-12-01 12:40–12:50 · F0 · Scaffold del front
- **Hecho:** `web/` con create-next-app (Next.js 16.4.6, React 19.3, TS, ESLint, App Router, Tailwind 4). Scripts `dev`/`start` en el puerto 3001. `next.config.ts` carga el `.env` de la raíz con `@next/env` (un solo `.env`) y expone `NEXT_PUBLIC_API_URL`. `npm run build` y `npm run lint` OK; `npm run dev` responde 200 en http://localhost:3001.
- **Notas:** Next 16 trae `web/AGENTS.md`, que pide leer `node_modules/next/dist/docs/` antes de escribir código (la API cambió respecto a versiones anteriores). Se mantiene ese archivo.
- **Commit:** `chore(web): crear proyecto Next.js en el puerto 3001`
- **Siguiente paso:** levantar Postgres con docker compose.
