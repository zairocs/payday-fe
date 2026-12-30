# Paydrop frontend

Modern, responsive personal budgeting web app built around **payday-driven budget months** (not calendar months), with strict RBAC (`USER` and `SUPER_ADMIN`).

All data comes from the Paydrop API (the `payday-be` repo), so start that first. `src/lib/api/client.ts` is the only place that calls it.

## Setup

```bash
npm install
cp .env.example .env
npm run dev   # passes /api on to http://localhost:3000, or to API_URL if set
```

## Scripts

- `npm run dev` — Start Vite dev server
- `npm run type-check` — Strict TypeScript check (`tsc -b`)
- `npm run lint` — ESLint with zero warnings allowed
- `npm run test` — Run Vitest unit tests (including `/src/domain`)
- `npm run build` — Production build (`tsc -b && vite build`)
- `npm run check` — Run lint, type-check, tests, and build

## Hosting

The app and API must share one address, because the sign-in cookie is `SameSite=Strict` and the CSP allows only same-origin calls. On Vercel, add this as the first entry of `rewrites` in `vercel.json`, with the API's real address:

```json
{ "source": "/api/:path*", "destination": "https://YOUR-API.onrender.com/api/:path*" }
```

## Security Headers

Hosting configuration with strict CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and `HSTS` is provided in [`vercel.json`](./vercel.json).
