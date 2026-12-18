---
name: Order confirmation and delivery claims
description: Product constraints for truthful order confirmation, payment states, and delivery tracking.
---

Order confirmation means the backend verified that the order exists; it must not imply a verified payment. Cash on delivery and Sham Cash orders remain unpaid until an active authorized administrator confirms actual receipt. Record the confirmation time and administrator identity. Sham Cash is manual unless a real provider flow is explicitly implemented and configured.

**Why:** The user explicitly distinguishes order creation from payment confirmation and assigned receipt confirmation to an authorized administrator.

**How to apply:** Keep confirmation copy and payment status separate. Never use screenshot example references, dates, or prices as customer data. Do not imply Sham Cash payments are automatically processed.

Only show delivery estimates provided reliably by the backend. Without one, explain that the delivery date will be set when the order status is updated. Where live tracking is unavailable, show the latest stored status without a fabricated location.

**Why:** The user prohibits invented delivery promises and fake live tracking.

**How to apply:** Carry these rules into confirmation, order details, tracking, and future payment screens.
