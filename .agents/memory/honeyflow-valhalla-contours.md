---
name: HoneyFlow Valhalla contour checks
description: Validation rule for using road-based travel-time contours in delivery coverage.
---

Do not use Valhalla isochrone polygon membership alone as a final delivery-address eligibility or pricing decision. Cross-check representative points with point-to-point routes and investigate any disagreement before relying on either result.

**Why:** The local Damascus trial produced mismatches between route estimates and isochrone containment, so the polygons were not reliable enough by themselves for address classification.

**How to apply:** In future travel-time or delivery-coverage work, validate the same coordinates through both APIs, resolve discrepancies, and field-check estimates before using them for commercial rules.
