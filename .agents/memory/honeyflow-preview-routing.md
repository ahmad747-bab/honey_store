---
name: HoneyFlow preview routing
description: Keep the Expo app preview host distinct from the API host when testing HoneyFlow.
---

Use the Expo preview host for mobile app routes and the regular Replit dev host for API requests. Opening an app route on the API host returns “Backend Not Configured”; the API remains reachable there under `/api`.

**Why:** In this workspace, the Expo app and API use separate Replit hostnames. A browser can otherwise appear to have a broken app even when the API works.

**How to apply:** When testing HoneyFlow in a browser, open the `REPLIT_EXPO_DEV_DOMAIN` preview and let the client call the API using its configured `REPLIT_DEV_DOMAIN` base URL.
