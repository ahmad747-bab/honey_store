---
name: React Native SVG selector security
description: Security and compatibility rationale for react-native-svg's nested css-select override.
---

Keep the `css-select` override scoped to `react-native-svg` when addressing advisories in its nested CSS selector stack. The current tested mapping is `css-select` 7.0.0 with `css-what` 8.1.0; do not broaden the override to unrelated packages without checking their APIs.

**Why:** the installed `react-native-svg` version still accepts the older `css-select` range, while its use of the selector API also works with the patched newer major. The Expo bundle and a selector smoke test passed after the scoped override.

**How to apply:** keep dependency-audit findings clear, then run mobile typecheck, Expo iOS and Android bundles, and a selector smoke test before changing or removing this override.
