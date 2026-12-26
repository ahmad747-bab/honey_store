# Esraa Royal Honey: mobile app

Instructions for coding agents (Codex, Claude Code) and teammates. Answer the user in Arabic.
`replit.md` holds the older background. Where the two disagree, this file is right.

The app is `artifacts/mobile`: Expo Router, TypeScript, Arabic first (RTL) with English.
This branch (`mobile-app`) is a separate project from the website branches. Never merge them.

## The server

The app talks to the Laravel store, not to `artifacts/api-server` (that one is the old server and is no longer used).
The address is in `artifacts/mobile/lib/apiOrigin.ts` and `EXPO_PUBLIC_API_URL` overrides it:

- Default: Hamza's laptop through ngrok. It works only while his laptop and the link are on, and it uses his real data.
- Your own copy of the website: `EXPO_PUBLIC_API_URL=http://<your-computer-ip>:8000/app`
  and start the website with `php artisan serve --host=0.0.0.0`.

Prices, discounts, offers, stock and permissions are decided by the server. The app only shows them.
A feature that needs new data starts in the website repository branch (`routes/mobile-app.php`, `app/Services/MobileApp`).

## Commands

```bash
pnpm install
cd artifacts/mobile
pnpm exec expo start            # open with Expo Go
pnpm typecheck                  # must be clean before every push
node --test lib/authErrorMessage.test.mjs lib/cart-errors.test.mjs lib/days.test.mjs lib/guest-cart-merge.test.mjs lib/registration-validation.test.mjs lib/offer-sections.test.mjs
pnpm build:web-app <path to the website>/public/m    # the version that opens at /m
```

`public/m` is not in Git. After changing the app, rebuild it on the computer that serves the link, or the link keeps showing the old app.

## Rules

- `git pull` before starting. Work only on this branch and never use `--force`.
- Never commit `.env` files, `SESSION_SECRET`, `DATABASE_URL`, keys or database files.
- Every visible text has Arabic and English. Arabic money and dates use the digits 0-9.
- Keep the existing screens and honey theme; reuse the components in `artifacts/mobile/components`.
- Do not edit the generated API client in `lib/api-client-react`; it comes from `lib/api-spec/openapi.yaml`.
- Keep `minimumReleaseAge` in `pnpm-workspace.yaml`.
- Some old screens are left without a link on purpose (quotations, product families, delivery pricing, payment confirmation).
