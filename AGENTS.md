# Esraa Royal Honey: website and server

Instructions for coding agents (Codex, Claude Code) and teammates. Answer the user in Arabic.

Laravel 13 + PHP 8.3 + PostgreSQL store for honey and hive products, Arabic first (RTL) with English.
This repository has two halves on separate branches:

| Branch | What it holds | Who works on it |
|---|---|---|
| `hamza-backend` | Website, admin dashboard, courier and supplier pages, and the API the app uses | Hamza |
| `hamed-web` | Hamed's changes to the website, made from `hamza-backend` | Hamed |
| `mobile-app` | The Expo app (HoneyFlow). A different project, never merge it with the others | Hamed |

## Working rules

- Work only on your own branch. Never push to someone else's branch and never use `--force`.
- Before starting: `git pull`, and `git merge origin/hamza-backend` when you are on `hamed-web`.
- Small commits, one subject each. When done, open a pull request from `hamed-web` into `hamza-backend`.
- Do not commit `.env`, keys, database files or customer data.
- Do not delete or rewrite existing features to make a new one easier. Ask first.

## First run on a new computer

Needs PHP 8.3 with `pdo_pgsql`, `pgsql`, `mbstring`, `openssl`, `curl`, `fileinfo`, `gd`, plus Composer and PostgreSQL 17 or newer.

The base tables were created outside Laravel, so `php artisan migrate` alone cannot build the database.
Ask Hamza for `honey-store-clean.sql` (products, offers and demo accounts, no real customers).

```bash
composer install
cp .env.example .env            # then set DB_PASSWORD
php artisan key:generate
createdb -U postgres hony_store # the name is spelled "hony_store"
psql -U postgres -d hony_store -f honey-store-clean.sql
php artisan migrate             # only what is newer than the file
php artisan serve               # http://127.0.0.1:8000
```

Demo accounts come with the file. Hamza sends their password separately. The dashboard is at `/admin`.
Alpine and Leaflet are served from `public/vendor`. The Tailwind classes of the store pages are in one ready file, `public/css/site.css`.
After using a Tailwind class the site did not use before, rebuild it (needs Node, about a minute the first time) and commit `site.css` with `site.css.gz`:

```bash
node resources/css/build.mjs
```

Without that the new class has no effect; `PageSpeedTest` names the missing ones. Colors and fonts are in `tailwind.config.cjs`.
Each computer has its own database. An account created on one computer does not appear on the other.

## Where things are

- `routes/web.php` website and dashboard, `routes/mobile-app.php` the app's API under `/app/api`.
- `app/Http/Controllers` thin controllers: validate, call a service, return a view or JSON.
- `app/Services/Store/Contracts` interfaces, `app/Services/Store/Database` their implementations.
- `app/Services/Admin` dashboard, `app/Services/MobileApp` app API, `app/Services/Chat` the assistant.
- `app/Models/ProductVariant.php` `pricing()` is the only place prices are calculated.
- `config/store.php` trade discounts, order stages, cities, payment methods, hive reward.
- `resources/views` Blade. `public/css/admin.css` and `public/js/admin.js` belong to the dashboard.
- `deploy/` moving the store to a real Ubuntu server (`deploy/README.md`). `php artisan store:launch-copy` makes the clean package, `php artisan store:ready` checks the server.
- `storage/app/chatbot_knowledge.json` what the assistant knows. Update it when a feature changes.

## Rules that are easy to break

- Controllers must not import `App\Models`; go through a service (`ServiceLayerTest` checks this).
- Every visible text has Arabic and English. Keep the honey theme and reuse the existing components in `resources/views/components`.
- Order stages are `pending`, `preparing`, `out_for_delivery`, `delivered`, plus `cancelled`. The app depends on them.
- The app reads `/app/api`. Do not rename or remove fields there; adding new ones is safe.
- An order stores the price at which it was placed. Never recalculate old orders.
- Offers and trade discounts are not added together; the lower price wins.
- Change the database only with a new migration. Never edit an old one, and never run `migrate:fresh`: it deletes the tables that migrations cannot rebuild.
- Do not run `config:cache`.

## Tests

```bash
php artisan store:test-db       # once, and again after every new migration
php artisan test                # everything, about two minutes
php artisan test tests/Feature/AdminOrdersTest.php
```

Tests use their own database, `hony_store_test`. Run the related tests while working and all of them before a pull request.
