import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateDeliveryQuote,
  directDistanceKm,
  type DeliveryPricingConfig,
} from "./delivery-pricing-service";

const baseConfig = (): DeliveryPricingConfig => ({
  mode: "distance_tiers",
  isActive: true,
  originLatitude: 0,
  originLongitude: 0,
  maximumDistanceKm: 20,
  baseFeeSyp: null,
  pricePerKmSyp: null,
  includedDistanceKm: null,
  minimumFeeSyp: null,
  maximumFeeSyp: null,
  revision: 3,
  tiers: [
    { fromKm: 0, toKm: 5, feeSyp: "2.00", isActive: true, sortOrder: 0 },
    { fromKm: 5, toKm: 20, feeSyp: "4.00", isActive: true, sortOrder: 1 },
  ],
  zones: [],
});

function latitudeAtDistance(distanceKm: number): number {
  let low = 0;
  let high = 1;
  for (let index = 0; index < 80; index += 1) {
    const middle = (low + high) / 2;
    if (directDistanceKm(0, 0, middle, 0) < distanceKm) low = middle;
    else high = middle;
  }
  const roundedBoundary = [high, high + 1e-7, high + 2e-7].find(
    (candidate) => directDistanceKm(0, 0, candidate, 0) === distanceKm,
  );
  assert.notEqual(roundedBoundary, undefined);
  return roundedBoundary!;
}

test("direct distance uses Haversine and rounds to the nearest meter", () => {
  assert.equal(directDistanceKm(0, 0, 0, 0), 0);
  assert.equal(directDistanceKm(0, 0, 1, 0), 111.195);
  assert.throws(() => directDistanceKm(91, 0, 0, 0), {
    code: "INVALID_COORDINATES",
  });
});

test("distance tiers assign exact boundaries to the next tier and include the final maximum", () => {
  const config = baseConfig();
  const atFiveKm = calculateDeliveryQuote(
    config,
    "damascus",
    latitudeAtDistance(5),
    0,
  );
  assert.equal(atFiveKm.quote?.directDistanceKm, 5);
  assert.equal(atFiveKm.quote?.feeSyp, "4.00");

  const atMaximum = calculateDeliveryQuote(
    config,
    "damascus",
    latitudeAtDistance(20),
    0,
  );
  assert.equal(atMaximum.quote?.feeSyp, "4.00");
  assert.equal(
    calculateDeliveryQuote(
      config,
      "damascus",
      latitudeAtDistance(20.001),
      0,
    ).unavailableReason,
    "DISTANCE_OUT_OF_RANGE",
  );
});

test("per-kilometer pricing charges only beyond included distance and rounds up", () => {
  const config = baseConfig();
  config.mode = "per_kilometer";
  config.baseFeeSyp = "2.00";
  config.pricePerKmSyp = "1.00";
  config.includedDistanceKm = 1;
  config.tiers = [];
  const fiveKm = calculateDeliveryQuote(
    config,
    "damascus",
    latitudeAtDistance(5),
    0,
  );
  assert.equal(fiveKm.quote?.feeSyp, "6.00");

  config.baseFeeSyp = "0.00";
  config.pricePerKmSyp = "0.01";
  config.includedDistanceKm = 0;
  const oneMeter = calculateDeliveryQuote(
    config,
    "damascus",
    latitudeAtDistance(0.001),
    0,
  );
  assert.equal(oneMeter.quote?.feeSyp, "0.01");
});

test("zone pricing selects the smallest matching circle and respects city coverage", () => {
  const config = baseConfig();
  config.mode = "zones";
  config.tiers = [];
  config.zones = [
    {
      nameAr: "نطاق واسع",
      nameEn: "Wide zone",
      cityCode: "damascus",
      centerLatitude: 0,
      centerLongitude: 0,
      radiusKm: 10,
      feeSyp: "8.00",
      isActive: true,
      sortOrder: 0,
    },
    {
      nameAr: "نطاق قريب",
      nameEn: "Near zone",
      cityCode: "damascus",
      centerLatitude: 0,
      centerLongitude: 0,
      radiusKm: 1,
      feeSyp: "3.50",
      isActive: true,
      sortOrder: 1,
    },
    {
      nameAr: "منطقة مجانية",
      nameEn: "Free zone",
      cityCode: "damascus",
      centerLatitude: 0,
      centerLongitude: 0,
      radiusKm: 0.2,
      feeSyp: "0.00",
      isActive: true,
      sortOrder: 2,
    },
    {
      nameAr: "غير مفعّلة",
      nameEn: "Inactive zone",
      cityCode: "damascus",
      centerLatitude: 0,
      centerLongitude: 0,
      radiusKm: 100,
      feeSyp: null,
      isActive: false,
      sortOrder: 3,
    },
  ];
  const inside = calculateDeliveryQuote(
    config,
    "damascus",
    latitudeAtDistance(0.5),
    0,
  );
  assert.equal(inside.quote?.feeSyp, "3.50");
  assert.match(inside.quote?.matchedRule ?? "", /Near zone/);
  const free = calculateDeliveryQuote(
    config,
    "damascus",
    latitudeAtDistance(0.1),
    0,
  );
  assert.equal(free.quote?.feeSyp, "0.00");

  assert.equal(
    calculateDeliveryQuote(
      config,
      "aleppo",
      latitudeAtDistance(0.5),
      0,
    ).unavailableReason,
    "ZONE_NOT_COVERED",
  );
});

test("inactive pricing is not offered even when a draft could calculate a fee", () => {
  const config = baseConfig();
  config.isActive = false;
  assert.equal(
    calculateDeliveryQuote(config, "damascus", 0, 0).unavailableReason,
    "NO_DELIVERY_PRICING",
  );
});
