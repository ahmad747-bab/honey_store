# HoneyFlow authentication API

The API contract is maintained in `lib/api-spec/openapi.yaml`. The Express
server mounts it below `/api`; generated React hooks and request validators are
regenerated with `pnpm --filter @workspace/api-spec run codegen`.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Create a customer, merchant, or pharmacist account and request an email verification code. |
| `POST` | `/api/auth/login` | Sign in with an email address or phone number and password. |
| `GET` | `/api/auth/me` | Return the current user. Requires `Authorization: Bearer <token>`. |
| `POST` | `/api/auth/logout` | Revoke the current bearer session. |
| `POST` | `/api/auth/verification/resend` | Request another registration or password recovery code. |
| `POST` | `/api/auth/verification/verify` | Verify a four-digit code. Password recovery returns a short-lived reset token. |
| `POST` | `/api/auth/password-reset/request` | Request a recovery code without disclosing whether the account exists. |
| `POST` | `/api/auth/password-reset/complete` | Set a new password and revoke existing sessions. |

Request and response fields, status codes, and schemas are documented in the
OpenAPI file. API errors use `{ "code", "message", "field" }`.

## Database and account rules

The Drizzle schema lives in `lib/db/src/schema/auth.ts`. It stores users,
profiles, account approvals, verification tokens, opaque sessions, and
rate-limit buckets. Registration rejects `admin` and `delivery_agent` account
types. Merchant and pharmacist accounts remain `pending_approval`; selecting
either type never grants professional access.

Apply schema changes only to the development database with
`pnpm --filter @workspace/db run push`. Do not run schema pushes against the
production database.

## Verification delivery

Development mode (`NODE_ENV=development` or `NODE_ENV=test`) returns the generated
four-digit code in the API response and labels it as development-only. The app
shows that code only in its development build. No email or SMS is claimed to
have been sent.

Production email verification uses the connected Resend integration when
`HONEYFLOW_EMAIL_FROM_ADDRESS` is set to an address on a verified sending
domain. If that sender is unset, a configured email webhook can deliver the
message instead. Production
requires a configured delivery provider for each channel in use:

- `HONEYFLOW_EMAIL_FROM_ADDRESS` (Resend sender address)
- `HONEYFLOW_EMAIL_WEBHOOK_URL`
- `HONEYFLOW_EMAIL_WEBHOOK_TOKEN`
- `HONEYFLOW_SMS_WEBHOOK_URL`
- `HONEYFLOW_SMS_WEBHOOK_TOKEN`

The configured URL receives an HTTPS `POST` with a bearer token and JSON body:
`{ "channel", "to", "code", "purpose", "expiresInSeconds" }`. A successful
2xx response means the provider accepted the request. If configuration is
missing or delivery fails, the API returns `503` instead of reporting success.
Store provider tokens in Replit Secrets; never commit them.

## Required runtime configuration

- `DATABASE_URL` — PostgreSQL connection string.
- `SESSION_SECRET` — Replit Secret used to HMAC session, verification, and
  rate-limit values. Configure it before starting the API.
- `PORT` — API server port, supplied by the workflow.
- `EXPO_PUBLIC_API_URL` — optional API origin for the mobile app. In Replit
  preview, the app falls back to `EXPO_PUBLIC_DOMAIN`.

The API uses scrypt for passwords, stores only HMAC digests of verification
codes and bearer tokens, applies database-backed rate limits, expires sessions,
and revokes them after password changes. Native apps store the session token
with Expo SecureStore; the web preview uses AsyncStorage because SecureStore is
not available in browsers.

## Tests

`pnpm --filter @workspace/api-server run test` runs HTTP integration tests
against the configured development database. Test-created user records are
removed after the suite.
