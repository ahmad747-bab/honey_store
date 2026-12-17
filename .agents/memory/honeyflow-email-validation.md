---
name: HoneyFlow email validation
description: Keep email normalization and syntax checks consistent across HoneyFlow registration, sign-in, and recovery.
---

- Treat the generated registration email schema as the source of truth for practical email syntax and length.
- Normalize email addresses by trimming surrounding whitespace and lowercasing before validation, comparison, saving, sign-in, and verification.
- Normalize the registration request before applying its generated body schema so harmless outer whitespace is accepted while internal spaces remain invalid.
- Keep the named unique indexes on email and phone as the final protection against concurrent duplicate registrations; translate their constraint names to field-specific conflicts.

**Why:** The registration screen and service had a permissive regex that did not match the generated API schema. A pre-insert duplicate query alone also cannot prevent simultaneous requests from racing.

**How to apply:** Reuse the shared email validator and normalizer in new registration, login, recovery, and verification paths; do not add case-insensitive database migrations when canonical values and the existing unique index already enforce the policy.
