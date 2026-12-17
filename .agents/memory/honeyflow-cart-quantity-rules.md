---
name: HoneyFlow cart quantity rules
description: Preserve recoverable cart controls when price or stock conditions change.
---

- Require current product availability, sufficient confirmed stock, and a verified price before increasing an existing cart line.
- Keep the increment control enabled when the price changed but stock still permits an increase, so the user can reach the existing price-confirmation step.
- Allow decreases and explicit removal even when stock or product availability has since become invalid; those actions help users recover their cart.
- For guest carts, validate a candidate preview before committing an increase. Do not publish rejected candidate quantities as the saved cart state.

**Why:** Hiding the increment control on a changed price made the confirmation flow unreachable, and validating decreases as if they were purchases prevented users from correcting quantities after stock changed.

**How to apply:** Keep server and client cart rules distinct for increases versus decreases/removals, and preserve the cart's last confirmed state after rejected or failed increases.
