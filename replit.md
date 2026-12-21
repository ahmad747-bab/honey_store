# HoneyFlow

HoneyFlow is a honey marketplace app for customers and professional buyers.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm --filter @workspace/mobile run dev` — run the Expo mobile app
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run test` — API integration tests; they write to `DATABASE_URL`, so run only with a disposable isolated PostgreSQL database, never the shared development or production database
- Required env: `DATABASE_URL`, `SESSION_SECRET`, `PORT`
- Optional delivery env: `HONEYFLOW_EMAIL_WEBHOOK_URL`, `HONEYFLOW_EMAIL_WEBHOOK_TOKEN`, `HONEYFLOW_SMS_WEBHOOK_URL`, `HONEYFLOW_SMS_WEBHOOK_TOKEN`
- Resend verification sender: `HONEYFLOW_EMAIL_FROM_ADDRESS` (address on a verified sending domain)
- Optional mobile env: `EXPO_PUBLIC_API_URL` (falls back to `EXPO_PUBLIC_DOMAIN` in Replit preview)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/mobile/app/` — Expo Router screens
- `artifacts/mobile/providers/AuthProvider.tsx` — registration flow, session state, and mobile API setup
- `artifacts/api-server/src/routes/auth.ts` — authentication HTTP endpoints
- `artifacts/api-server/src/services/auth-service.ts` — authentication and verification logic
- `artifacts/api-server/src/lib/auth/` — password hashing, code delivery, identifiers, and rate limits
- `lib/db/src/schema/auth.ts` — PostgreSQL schema source of truth
- `lib/api-spec/openapi.yaml` — API contract source of truth

## Architecture decisions

- Keep Drizzle as the existing database layer; apply schema pushes only to development.
- Generate API hooks and validation schemas from OpenAPI; do not edit generated files directly.
- Store opaque bearer tokens and verification codes as HMAC digests; hash passwords with scrypt.
- Public registration is limited to customers, merchants, and pharmacists. Professional access requires approval.
- Use development-only OTP responses until a real email/SMS provider is configured.

## Product

The Expo app and API include Arabic/English catalog browsing, registration and
OTP verification, password recovery, guest and authenticated carts, checkout,
orders and cancellation, delivery-pricing administration, payment-confirmation
administration, professional-account approval, delivery-agent tracking/history,
quotations, and support. Delivery-zone data and prices still require business
approval before activation; test fixtures and canvas mockups are not commercial
configuration. No payment or messaging provider should be treated as live
without its required configuration and verification.

## User preferences

- Preserve the existing Stitch screen designs when connecting backend behavior.
- Do not add future modules unless the user requests them.

## Gotchas

- Auth endpoints are mounted below `/api`; use the OpenAPI spec before changing generated clients.
- Production OTP endpoints require provider configuration and otherwise return `503`.
- `pnpm --filter @workspace/db run push` is for the development database only.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
