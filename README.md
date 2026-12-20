# Payday Buckets — Phase 1 (Frontend)

Modern, responsive personal budgeting web app built around **payday-driven budget months** (not calendar months), with strict RBAC (`USER` and `SUPER_ADMIN`).

> **Important (Phase 1):** Authentication, roles, and storage are a **mock layer for development only**. No passwords are hashed or tokens signed in the browser. Phase 2 replaces only `src/lib/api/` with a NestJS + PostgreSQL backend.

## Setup

```bash
npm install
cp .env.example .env
npm run dev
```

## Scripts

- `npm run dev` — Start Vite dev server
- `npm run type-check` — Strict TypeScript check (`tsc --noEmit`)
- `npm run lint` — ESLint with zero warnings allowed
- `npm run test` — Run Vitest unit tests (including `/src/domain`)
- `npm run build` — Production build (`tsc -b && vite build`)
- `npm run check` — Run lint, type-check, tests, and build

## Security Headers

Hosting configuration with strict CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and `HSTS` is provided in [`vercel.json`](./vercel.json).
