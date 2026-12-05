---
name: Order confirmation and delivery claims
description: Product constraints for truthful order confirmation, payment states, and delivery tracking.
---

Order confirmation means the backend verified that the order exists; it must not imply a verified payment. Cash on delivery remains unpaid until collection is actually recorded. Pending electronic payments must never appear paid.

**Why:** The user explicitly distinguishes order creation from payment confirmation.

**How to apply:** Keep confirmation copy and payment status separate. Never use screenshot example references, dates, or prices as customer data.

Only show delivery estimates provided reliably by the backend. Without one, explain that the delivery date will be set when the order status is updated. Where live tracking is unavailable, show the latest stored status without a fabricated location.

**Why:** The user prohibits invented delivery promises and fake live tracking.

**How to apply:** Carry these rules into confirmation, order details, tracking, and future payment screens.
