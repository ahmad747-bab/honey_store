---
name: HoneyFlow development fixture guards
description: Environment checks for local HoneyFlow test-account and catalog fixture tools.
---

**Rule:** Gate HoneyFlow development-only fixture tools with `NODE_ENV=development` and the per-command `HONEYFLOW_DEV_TEST_DATA=enabled` opt-in; do not use `REPLIT_ENVIRONMENT` as the deciding guard.

**Why:** The Replit workspace shell reported `REPLIT_ENVIRONMENT=production` while HoneyFlow's development workflows were active, which incorrectly blocked local fixture setup.

**How to apply:** Keep fixture commands out of public HTTP routes, require both explicit local checks, and never set or override runtime-managed environment variables.
