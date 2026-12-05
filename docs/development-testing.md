# HoneyFlow Development Testing

This guide uses only the Replit development preview and development PostgreSQL database. It does not change production settings or send real email/SMS.

## Open the app and check the API

1. In Replit, open the **HoneyFlow** mobile artifact preview. The artifact is mounted at `/mobile/`; the home screen route is `/home`.
2. The existing development workflows are **artifacts/mobile: expo** and **artifacts/api-server: API Server**. The mobile dev command supplies the Replit development domain; the app uses that same origin for `/api` requests.
3. From the Replit Shell, check the API health endpoint:

   ```sh
   curl -fsS "https://${REPLIT_DEV_DOMAIN}/api/healthz"
   ```

   A healthy response is `{"status":"ok"}`. The backend uses the existing workspace `DATABASE_URL`; do not print or copy that value.

## Prepare the test catalog and checkout options

Run this in the Replit Shell to seed the two synthetic, clearly labeled products and local-only checkout options:

```sh
NODE_ENV=development HONEYFLOW_DEV_TEST_DATA=enabled \
  pnpm --filter @workspace/api-server run dev:test-fixtures seed
```

The products are published in development with explicit SYP test prices, known stock, and neutral image placeholders. They are deliberately not marked as blocked sample products, so checkout can test them; their names and descriptions identify them as test-only. No professional price is set.

The delivery option is a local checkout simulation with no real dispatch, fee, or estimate. The only supported payment method is labeled test-only and leaves orders unpaid. Neither option processes money or promises delivery.

Check what the fixtures contain without printing personal account data:

```sh
NODE_ENV=development HONEYFLOW_DEV_TEST_DATA=enabled \
  pnpm --filter @workspace/api-server run dev:test-fixtures status
```

## Create test accounts

Run the command once for each desired role:

```sh
NODE_ENV=development HONEYFLOW_DEV_TEST_DATA=enabled \
  pnpm --filter @workspace/api-server run dev:test-account
```

Choose `customer`, `merchant`, `pharmacist`, `delivery_agent`, or `admin`. Use a unique email matching `hf-test-...@example.test`; enter a valid test phone and choose a password of at least 12 characters. The password prompt is hidden, the password is hashed by HoneyFlow's existing `scrypt` code, and the tool never prints it. Administrator creation also requires typing `ADMIN`.

The tool refuses to run unless the development-only flag is set, and refuses if any email/SMS webhook is configured. It uses HoneyFlow's existing OTP creation and verification logic; it displays the development OTP in the local shell because no message is sent. Enter it at the prompt. If you leave an account pending, verify it later with:

```sh
NODE_ENV=development HONEYFLOW_DEV_TEST_DATA=enabled \
  pnpm --filter @workspace/api-server run dev:test-account -- verify
```

Merchant and pharmacist accounts remain pending approval; the setup does not approve them automatically. All accounts require contact verification before login. Admin and delivery-agent accounts are created only through this local tool, never through public registration.

## Test the customer journey

1. Create and verify a customer test account with the command above.
2. In the HoneyFlow preview, sign in using the email and password you entered.
3. Browse the catalog. Add one or both products whose names begin with **TEST ONLY** / **اختبار فقط** to the cart.
4. Continue to the delivery-address screen and save a Damascus test address.
5. Select the clearly labeled test-only delivery and cash-on-delivery options, then confirm the order.
6. Confirm the order summary and unpaid status. Open **Account → My orders** to view the saved order.
7. Use **Log out** from the account screen.

Orders created this way are development records only. Cash on delivery is not recorded as paid, and no real courier is contacted.

## Reset test accounts and orders

The reset deletes only accounts created by the test tool (reserved `.test` email plus an internal fixture marker) and their dependent cart, address, session, and order rows. It restores the reserved test products' stock and leaves the clearly labeled catalog and checkout options ready for another run. It does not touch manually registered accounts or products outside the fixture namespace.

Because reset removes test-account orders, it requires an explicit one-command confirmation:

```sh
NODE_ENV=development HONEYFLOW_DEV_TEST_DATA=enabled \
HONEYFLOW_CONFIRM_TEST_RESET=YES \
  pnpm --filter @workspace/api-server run dev:test-fixtures reset
```

The reset command requires `NODE_ENV=development` and an explicit one-command opt-in; the published API starts with `NODE_ENV=production` and cannot pass that guard. Do not add these flags to shared or production environment settings.

## Current limitations

- The admin and delivery-agent roles have no dedicated dashboard in the app; their test accounts are for authentication and role-data checks only.
- Merchant and pharmacist accounts are intentionally unapproved unless an authorized review flow is added later.
- The development OTP is visible in the local shell only. No real OTP-provider delivery is configured or tested by this setup.
