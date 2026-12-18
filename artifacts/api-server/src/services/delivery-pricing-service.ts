import { asc, eq, sql } from "drizzle-orm";
import type {
  AdminDeliveryPricingPreviewRequest,
  AdminDeliveryPricingPreviewResponse,
  AdminDeliveryPricingRequest,
  AdminDeliveryPricingResponse,
  AdminDeliveryPricingSettings,
  AddressCityCode,
  DeliveryPricingMode,
} from "@workspace/api-zod";
import { parseSypMinorUnits, sypMinorUnitsToAmount } from "@workspace/api-zod";
import {
  db,
  deliveryPricingSettings,
  deliveryPricingTiers,
  deliveryPricingZones,
  users,
} from "@workspace/db";

const SETTINGS_ID = 1;
const EARTH_RADIUS_KM = 6371.0088;
const MAX_FEE_MINOR_UNITS = 999_999_999_999n;

type PricingQuery = Pick<typeof db, "select">;
type DeliveryAddressLocation = {
  cityCode: AddressCityCode;
  latitude: number | null;
  longitude: number | null;
};

export type DeliveryPricingConfig = AdminDeliveryPricingRequest & {
  revision: number;
};
type PricingTier = AdminDeliveryPricingRequest["tiers"][number];
type PricingZone = AdminDeliveryPricingRequest["zones"][number];

export class DeliveryPricingError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "DeliveryPricingError";
  }
}

export type DeliveryQuote = {
  mode: DeliveryPricingMode;
  revision: number;
  directDistanceKm: number;
  feeSyp: string;
  matchedRule: string;
  snapshot: Record<string, unknown>;
};

export type DeliveryQuoteUnavailableReason =
  | "NO_DELIVERY_PRICING"
  | "ADDRESS_COORDINATES_REQUIRED"
  | "DISTANCE_OUT_OF_RANGE"
  | "ZONE_NOT_COVERED";

export type DeliveryQuoteResult =
  | { quote: DeliveryQuote; unavailableReason: null }
  | {
      quote: null;
      unavailableReason: DeliveryQuoteUnavailableReason;
    };

function isCoordinatePairValid(latitude: number, longitude: number): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

export function directDistanceKm(
  fromLatitude: number,
  fromLongitude: number,
  toLatitude: number,
  toLongitude: number,
): number {
  if (
    !isCoordinatePairValid(fromLatitude, fromLongitude) ||
    !isCoordinatePairValid(toLatitude, toLongitude)
  ) {
    throw new DeliveryPricingError(
      "INVALID_COORDINATES",
      400,
      "Enter valid latitude and longitude coordinates.",
    );
  }

  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDelta = toRadians(toLatitude - fromLatitude);
  const longitudeDelta = toRadians(toLongitude - fromLongitude);
  const a =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(toRadians(fromLatitude)) *
      Math.cos(toRadians(toLatitude)) *
      Math.sin(longitudeDelta / 2) ** 2;
  const unrounded =
    2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(Math.min(1, Math.max(0, a))));
  // The API and stored order snapshot use kilometers rounded to the nearest meter.
  return Math.round(unrounded * 1000) / 1000;
}

function parseFee(value: string | null, field: string): bigint | null {
  if (value === null) return null;
  const amount = parseSypMinorUnits(value);
  if (amount === null || amount < 0n || amount > MAX_FEE_MINOR_UNITS) {
    throw new DeliveryPricingError(
      "INVALID_DELIVERY_PRICING",
      400,
      `${field} must be a non-negative SYP amount.`,
    );
  }
  return amount;
}

function validatePricingRequest(input: AdminDeliveryPricingRequest): void {
  if (!isCoordinatePairValid(input.originLatitude, input.originLongitude)) {
    throw new DeliveryPricingError(
      "INVALID_DELIVERY_PRICING",
      400,
      "Enter valid origin coordinates.",
    );
  }
  if (
    !Number.isFinite(input.maximumDistanceKm) ||
    input.maximumDistanceKm <= 0 ||
    input.maximumDistanceKm > 5000
  ) {
    throw new DeliveryPricingError(
      "INVALID_DELIVERY_PRICING",
      400,
      "Maximum delivery distance must be greater than zero and no more than 5,000 km.",
    );
  }

  parseFee(input.baseFeeSyp, "Base fee");
  parseFee(input.pricePerKmSyp, "Per-kilometer price");
  parseFee(input.minimumFeeSyp, "Minimum fee");
  parseFee(input.maximumFeeSyp, "Maximum fee");
  if (
    input.minimumFeeSyp !== null &&
    input.maximumFeeSyp !== null &&
    parseSypMinorUnits(input.minimumFeeSyp)! >
      parseSypMinorUnits(input.maximumFeeSyp)!
  ) {
    throw new DeliveryPricingError(
      "INVALID_DELIVERY_PRICING",
      400,
      "Minimum fee cannot exceed maximum fee.",
    );
  }

  if (input.mode === "distance_tiers") {
    if (
      input.tiers.length === 0 ||
      input.tiers.some(
        (tier) =>
          !Number.isFinite(tier.fromKm) ||
          !Number.isFinite(tier.toKm) ||
          tier.fromKm < 0 ||
          tier.toKm <= tier.fromKm ||
          tier.toKm > 5000 ||
          parseFee(tier.feeSyp, "Tier fee") === null,
      )
    ) {
      throw new DeliveryPricingError(
        "INVALID_DELIVERY_PRICING",
        400,
        "Distance tiers need valid ranges and non-negative fees.",
      );
    }
    const tiers = [...input.tiers].sort((a, b) => a.fromKm - b.fromKm);
    if (Math.abs(tiers[0]!.fromKm) > 0.0005) {
      throw new DeliveryPricingError(
        "INVALID_DELIVERY_PRICING",
        400,
        "Distance tiers must start at 0 km.",
      );
    }
    for (let index = 1; index < tiers.length; index += 1) {
      if (Math.abs(tiers[index]!.fromKm - tiers[index - 1]!.toKm) > 0.0005) {
        throw new DeliveryPricingError(
          "INVALID_DELIVERY_PRICING",
          400,
          "Distance tiers must be contiguous and cannot overlap.",
        );
      }
    }
    if (tiers[tiers.length - 1]!.toKm < input.maximumDistanceKm) {
      throw new DeliveryPricingError(
        "INVALID_DELIVERY_PRICING",
        400,
        "Distance tiers must cover the configured maximum distance.",
      );
    }
  }

  if (input.mode === "per_kilometer") {
    if (
      parseFee(input.baseFeeSyp, "Base fee") === null ||
      parseFee(input.pricePerKmSyp, "Per-kilometer price") === null ||
      input.includedDistanceKm === null ||
      !Number.isFinite(input.includedDistanceKm) ||
      input.includedDistanceKm < 0
    ) {
      throw new DeliveryPricingError(
        "INVALID_DELIVERY_PRICING",
        400,
        "Per-kilometer pricing requires a base fee, rate, and valid included distance.",
      );
    }
  }

  if (
    input.mode === "zones" &&
    (input.zones.length === 0 ||
      !input.zones.some((zone) => zone.isActive) ||
      input.zones.some(
        (zone) =>
          !zone.nameAr.trim() ||
          !zone.nameEn.trim() ||
          !isCoordinatePairValid(zone.centerLatitude, zone.centerLongitude) ||
          !Number.isFinite(zone.radiusKm) ||
          zone.radiusKm <= 0 ||
          zone.radiusKm > 5000 ||
          parseFee(zone.feeSyp, "Zone fee") === null,
      ))
  ) {
    throw new DeliveryPricingError(
      "INVALID_DELIVERY_PRICING",
      400,
      "Zone pricing needs at least one active zone with valid coordinates, radius, and fee.",
    );
  }
}

function formatDistance(value: number): string {
  return `${value.toFixed(3)} km`;
}

function toApiSettings(
  settings: typeof deliveryPricingSettings.$inferSelect,
  tiers: Array<typeof deliveryPricingTiers.$inferSelect>,
  zones: Array<typeof deliveryPricingZones.$inferSelect>,
): AdminDeliveryPricingSettings {
  return {
    mode: settings.mode,
    isActive: settings.isActive,
    originLatitude: settings.originLatitude,
    originLongitude: settings.originLongitude,
    maximumDistanceKm: Number(settings.maximumDistanceKm),
    baseFeeSyp: settings.baseFeeSyp,
    pricePerKmSyp: settings.pricePerKmSyp,
    includedDistanceKm:
      settings.includedDistanceKm === null
        ? null
        : Number(settings.includedDistanceKm),
    minimumFeeSyp: settings.minimumFeeSyp,
    maximumFeeSyp: settings.maximumFeeSyp,
    revision: settings.revision,
    tiers: tiers.map((tier) => ({
      id: tier.id,
      fromKm: Number(tier.fromKm),
      toKm: Number(tier.toKm),
      feeSyp: tier.feeSyp,
      sortOrder: tier.sortOrder,
    })),
    zones: zones.map((zone) => ({
      id: zone.id,
      nameAr: zone.nameAr,
      nameEn: zone.nameEn,
      cityCode: zone.cityCode,
      centerLatitude: zone.centerLatitude,
      centerLongitude: zone.centerLongitude,
      radiusKm: Number(zone.radiusKm),
      feeSyp: zone.feeSyp,
      isActive: zone.isActive,
      sortOrder: zone.sortOrder,
    })),
  };
}

async function requireActiveAdmin(userId: string): Promise<void> {
  const [user] = await db
    .select({ accountType: users.accountType, status: users.status })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user || user.accountType !== "admin" || user.status !== "active") {
    throw new DeliveryPricingError(
      "ADMIN_ONLY",
      403,
      "Administrator access is required.",
    );
  }
}

async function loadPricingConfig(
  executor: PricingQuery,
  lockForShare = false,
): Promise<DeliveryPricingConfig | null> {
  const query = executor
    .select()
    .from(deliveryPricingSettings)
    .where(eq(deliveryPricingSettings.id, SETTINGS_ID))
    .limit(1);
  const [settings] = lockForShare
    ? await query.for("share")
    : await query;
  if (!settings) return null;

  const [tiers, zones] = await Promise.all([
    executor
      .select()
      .from(deliveryPricingTiers)
      .where(eq(deliveryPricingTiers.settingsId, SETTINGS_ID))
      .orderBy(asc(deliveryPricingTiers.fromKm), asc(deliveryPricingTiers.sortOrder)),
    executor
      .select()
      .from(deliveryPricingZones)
      .where(eq(deliveryPricingZones.settingsId, SETTINGS_ID))
      .orderBy(asc(deliveryPricingZones.sortOrder), asc(deliveryPricingZones.id)),
  ]);
  return {
    mode: settings.mode,
    isActive: settings.isActive,
    originLatitude: settings.originLatitude,
    originLongitude: settings.originLongitude,
    maximumDistanceKm: Number(settings.maximumDistanceKm),
    baseFeeSyp: settings.baseFeeSyp,
    pricePerKmSyp: settings.pricePerKmSyp,
    includedDistanceKm:
      settings.includedDistanceKm === null
        ? null
        : Number(settings.includedDistanceKm),
    minimumFeeSyp: settings.minimumFeeSyp,
    maximumFeeSyp: settings.maximumFeeSyp,
    revision: settings.revision,
    tiers: tiers.map((tier) => ({
      fromKm: Number(tier.fromKm),
      toKm: Number(tier.toKm),
      feeSyp: tier.feeSyp,
      sortOrder: tier.sortOrder,
    })),
    zones: zones.map((zone) => ({
      nameAr: zone.nameAr,
      nameEn: zone.nameEn,
      cityCode: zone.cityCode,
      centerLatitude: zone.centerLatitude,
      centerLongitude: zone.centerLongitude,
      radiusKm: Number(zone.radiusKm),
      feeSyp: zone.feeSyp,
      isActive: zone.isActive,
      sortOrder: zone.sortOrder,
    })),
  };
}

export async function getAdminDeliveryPricing(
  userId: string,
): Promise<AdminDeliveryPricingResponse> {
  await requireActiveAdmin(userId);
  const [settings] = await db
    .select()
    .from(deliveryPricingSettings)
    .where(eq(deliveryPricingSettings.id, SETTINGS_ID))
    .limit(1);
  if (!settings) return { settings: null };
  const [tiers, zones] = await Promise.all([
    db
      .select()
      .from(deliveryPricingTiers)
      .where(eq(deliveryPricingTiers.settingsId, SETTINGS_ID))
      .orderBy(asc(deliveryPricingTiers.fromKm), asc(deliveryPricingTiers.sortOrder)),
    db
      .select()
      .from(deliveryPricingZones)
      .where(eq(deliveryPricingZones.settingsId, SETTINGS_ID))
      .orderBy(asc(deliveryPricingZones.sortOrder), asc(deliveryPricingZones.id)),
  ]);
  return { settings: toApiSettings(settings, tiers, zones) };
}

export async function updateAdminDeliveryPricing(
  userId: string,
  input: AdminDeliveryPricingRequest,
): Promise<AdminDeliveryPricingResponse> {
  await requireActiveAdmin(userId);
  validatePricingRequest(input);
  const revision = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(734003200)`);
    const [existing] = await tx
      .select({ revision: deliveryPricingSettings.revision })
      .from(deliveryPricingSettings)
      .where(eq(deliveryPricingSettings.id, SETTINGS_ID))
      .for("update");
    const nextRevision = (existing?.revision ?? 0) + 1;
    await tx
      .insert(deliveryPricingSettings)
      .values({
        id: SETTINGS_ID,
        mode: input.mode,
        isActive: input.isActive,
        originLatitude: input.originLatitude,
        originLongitude: input.originLongitude,
        maximumDistanceKm: input.maximumDistanceKm.toFixed(3),
        baseFeeSyp:
          input.baseFeeSyp === null
            ? null
            : sypMinorUnitsToAmount(parseSypMinorUnits(input.baseFeeSyp)!),
        pricePerKmSyp:
          input.pricePerKmSyp === null
            ? null
            : sypMinorUnitsToAmount(parseSypMinorUnits(input.pricePerKmSyp)!),
        includedDistanceKm:
          input.includedDistanceKm === null
            ? null
            : input.includedDistanceKm.toFixed(3),
        minimumFeeSyp:
          input.minimumFeeSyp === null
            ? null
            : sypMinorUnitsToAmount(parseSypMinorUnits(input.minimumFeeSyp)!),
        maximumFeeSyp:
          input.maximumFeeSyp === null
            ? null
            : sypMinorUnitsToAmount(parseSypMinorUnits(input.maximumFeeSyp)!),
        revision: nextRevision,
        updatedBy: userId,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: deliveryPricingSettings.id,
        set: {
          mode: input.mode,
          isActive: input.isActive,
          originLatitude: input.originLatitude,
          originLongitude: input.originLongitude,
          maximumDistanceKm: input.maximumDistanceKm.toFixed(3),
          baseFeeSyp:
            input.baseFeeSyp === null
              ? null
              : sypMinorUnitsToAmount(parseSypMinorUnits(input.baseFeeSyp)!),
          pricePerKmSyp:
            input.pricePerKmSyp === null
              ? null
              : sypMinorUnitsToAmount(parseSypMinorUnits(input.pricePerKmSyp)!),
          includedDistanceKm:
            input.includedDistanceKm === null
              ? null
              : input.includedDistanceKm.toFixed(3),
          minimumFeeSyp:
            input.minimumFeeSyp === null
              ? null
              : sypMinorUnitsToAmount(parseSypMinorUnits(input.minimumFeeSyp)!),
          maximumFeeSyp:
            input.maximumFeeSyp === null
              ? null
              : sypMinorUnitsToAmount(parseSypMinorUnits(input.maximumFeeSyp)!),
          revision: nextRevision,
          updatedBy: userId,
          updatedAt: new Date(),
        },
      });
    await tx
      .delete(deliveryPricingTiers)
      .where(eq(deliveryPricingTiers.settingsId, SETTINGS_ID));
    await tx
      .delete(deliveryPricingZones)
      .where(eq(deliveryPricingZones.settingsId, SETTINGS_ID));
    if (input.tiers.length > 0) {
      await tx.insert(deliveryPricingTiers).values(
        input.tiers.map((tier) => ({
          settingsId: SETTINGS_ID,
          fromKm: tier.fromKm.toFixed(3),
          toKm: tier.toKm.toFixed(3),
          feeSyp: sypMinorUnitsToAmount(parseSypMinorUnits(tier.feeSyp)!),
          sortOrder: tier.sortOrder,
        })),
      );
    }
    if (input.zones.length > 0) {
      await tx.insert(deliveryPricingZones).values(
        input.zones.map((zone) => ({
          settingsId: SETTINGS_ID,
          nameAr: zone.nameAr.trim(),
          nameEn: zone.nameEn.trim(),
          cityCode: zone.cityCode,
          centerLatitude: zone.centerLatitude,
          centerLongitude: zone.centerLongitude,
          radiusKm: zone.radiusKm.toFixed(3),
          feeSyp: sypMinorUnitsToAmount(parseSypMinorUnits(zone.feeSyp)!),
          isActive: zone.isActive,
          sortOrder: zone.sortOrder,
        })),
      );
    }
    return nextRevision;
  });

  const response = await getAdminDeliveryPricing(userId);
  if (!response.settings || response.settings.revision !== revision) {
    throw new Error("Saved delivery pricing could not be reloaded.");
  }
  return response;
}

export function calculateDeliveryQuote(
  config: DeliveryPricingConfig,
  cityCode: AddressCityCode,
  latitude: number,
  longitude: number,
  requireActive = true,
): DeliveryQuoteResult {
  if (requireActive && !config.isActive) {
    return { quote: null, unavailableReason: "NO_DELIVERY_PRICING" };
  }
  const distance = directDistanceKm(
    config.originLatitude,
    config.originLongitude,
    latitude,
    longitude,
  );
  if (distance > config.maximumDistanceKm) {
    return { quote: null, unavailableReason: "DISTANCE_OUT_OF_RANGE" };
  }

  let feeMinor: bigint | null = null;
  let matchedRule: string;
  let selectedTier: PricingTier | null = null;
  let selectedZone: PricingZone | null = null;
  let rateSnapshot: Record<string, unknown> | null = null;

  if (config.mode === "distance_tiers") {
    const sortedTiers = [...config.tiers].sort((a, b) => a.fromKm - b.fromKm);
    selectedTier =
      sortedTiers.find(
        (tier, index) =>
          distance >= tier.fromKm &&
          (distance < tier.toKm ||
            (index === sortedTiers.length - 1 && distance <= tier.toKm)),
      ) ?? null;
    if (!selectedTier) {
      return { quote: null, unavailableReason: "DISTANCE_OUT_OF_RANGE" };
    }
    feeMinor = parseSypMinorUnits(selectedTier.feeSyp);
    matchedRule = `${formatDistance(selectedTier.fromKm)}–${formatDistance(selectedTier.toKm)}`;
  } else if (config.mode === "per_kilometer") {
    const base = parseSypMinorUnits(config.baseFeeSyp ?? "");
    const rate = parseSypMinorUnits(config.pricePerKmSyp ?? "");
    if (
      base === null ||
      rate === null ||
      config.includedDistanceKm === null
    ) {
      return { quote: null, unavailableReason: "NO_DELIVERY_PRICING" };
    }
    const chargeableMilliKm = BigInt(
      Math.max(0, Math.round((distance - config.includedDistanceKm) * 1000)),
    );
    // Round the variable charge up to the next SYP minor unit, never down.
    const variableFee = (rate * chargeableMilliKm + 999n) / 1000n;
    feeMinor = base + variableFee;
    const minimum = parseSypMinorUnits(config.minimumFeeSyp ?? "");
    const maximum = parseSypMinorUnits(config.maximumFeeSyp ?? "");
    if (minimum !== null && feeMinor < minimum) feeMinor = minimum;
    if (maximum !== null && feeMinor > maximum) feeMinor = maximum;
    matchedRule = "base + per-kilometer rate";
    rateSnapshot = {
      baseFeeSyp: sypMinorUnitsToAmount(base),
      pricePerKmSyp: sypMinorUnitsToAmount(rate),
      includedDistanceKm: config.includedDistanceKm,
      minimumFeeSyp: config.minimumFeeSyp,
      maximumFeeSyp: config.maximumFeeSyp,
    };
  } else {
    const matchingZones = config.zones
      .filter((zone) => zone.isActive && zone.cityCode === cityCode)
      .map((zone) => ({
        zone,
        zoneDistance: directDistanceKm(
          zone.centerLatitude,
          zone.centerLongitude,
          latitude,
          longitude,
        ),
      }))
      .filter(({ zone, zoneDistance }) => zoneDistance <= zone.radiusKm)
      .sort(
        (left, right) =>
          left.zone.radiusKm - right.zone.radiusKm ||
          left.zone.sortOrder - right.zone.sortOrder,
      );
    selectedZone = matchingZones[0]?.zone ?? null;
    if (!selectedZone) {
      return { quote: null, unavailableReason: "ZONE_NOT_COVERED" };
    }
    feeMinor = parseSypMinorUnits(selectedZone.feeSyp);
    matchedRule = `${selectedZone.nameEn} zone`;
  }

  if (feeMinor === null || feeMinor < 0n) {
    return { quote: null, unavailableReason: "NO_DELIVERY_PRICING" };
  }
  const feeSyp = sypMinorUnitsToAmount(feeMinor);
  return {
    unavailableReason: null,
    quote: {
      mode: config.mode,
      revision: config.revision,
      directDistanceKm: distance,
      feeSyp,
      matchedRule,
      snapshot: {
        mode: config.mode,
        revision: config.revision,
        distanceMethod: "direct_line",
        originLatitude: config.originLatitude,
        originLongitude: config.originLongitude,
        maximumDistanceKm: config.maximumDistanceKm,
        directDistanceKm: distance,
        feeSyp,
        matchedRule,
        selectedTier: selectedTier
          ? {
              fromKm: selectedTier.fromKm,
              toKm: selectedTier.toKm,
              feeSyp: selectedTier.feeSyp,
            }
          : null,
        selectedZone: selectedZone
          ? {
              nameAr: selectedZone.nameAr,
              nameEn: selectedZone.nameEn,
              cityCode: selectedZone.cityCode,
              centerLatitude: selectedZone.centerLatitude,
              centerLongitude: selectedZone.centerLongitude,
              radiusKm: selectedZone.radiusKm,
              feeSyp: selectedZone.feeSyp,
            }
          : null,
        rateSnapshot,
      },
    },
  };
}

export async function getDeliveryQuoteForAddress(
  address: DeliveryAddressLocation,
  executor: PricingQuery = db,
  lockForShare = false,
): Promise<DeliveryQuoteResult> {
  const config = await loadPricingConfig(executor, lockForShare);
  if (!config || !config.isActive) {
    return { quote: null, unavailableReason: "NO_DELIVERY_PRICING" };
  }
  if (address.latitude === null || address.longitude === null) {
    return { quote: null, unavailableReason: "ADDRESS_COORDINATES_REQUIRED" };
  }
  if (!isCoordinatePairValid(address.latitude, address.longitude)) {
    return { quote: null, unavailableReason: "ADDRESS_COORDINATES_REQUIRED" };
  }
  return calculateDeliveryQuote(
    config,
    address.cityCode,
    address.latitude,
    address.longitude,
    true,
  );
}

export async function previewAdminDeliveryPricing(
  userId: string,
  input: AdminDeliveryPricingPreviewRequest,
): Promise<AdminDeliveryPricingPreviewResponse> {
  await requireActiveAdmin(userId);
  validatePricingRequest(input.settings);
  const result = calculateDeliveryQuote(
    { ...input.settings, revision: 0 },
    input.cityCode,
    input.destinationLatitude,
    input.destinationLongitude,
    false,
  );
  if (!result.quote) {
    throw new DeliveryPricingError(
      result.unavailableReason,
      400,
      result.unavailableReason === "ZONE_NOT_COVERED"
        ? "The destination is outside the configured delivery zones."
        : "The destination is outside the configured delivery range.",
    );
  }
  return {
    distanceMethod: "direct_line",
    directDistanceKm: result.quote.directDistanceKm,
    feeSyp: result.quote.feeSyp,
    matchedRule: result.quote.matchedRule,
  };
}
