---
name: HoneyFlow preview routing
description: Keep the Expo app preview host distinct from the API host when testing HoneyFlow.
---

Use the Expo preview host for mobile app routes. In the Expo web preview, keep API requests relative (`/api/...`) so Replit routes them to the API service on the same origin; use the regular Replit dev host as the absolute API origin on native platforms.

**Why:** Cross-origin registration from Replit's embedded Expo web preview reached an allowed preflight but the preview fetch wrapper failed before sending POST. The same-origin `/api` route sent POST directly to Node and avoided preflight.

**How to apply:** Open `REPLIT_EXPO_DEV_DOMAIN` for browser app routes. Unless `EXPO_PUBLIC_API_URL` is explicitly set, use a relative API base on web and `REPLIT_DEV_DOMAIN` on iOS/Android.
