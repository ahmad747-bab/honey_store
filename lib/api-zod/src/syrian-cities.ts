export const SYRIAN_CITIES = [
  { code: "damascus", ar: "دمشق", en: "Damascus" },
  { code: "aleppo", ar: "حلب", en: "Aleppo" },
  { code: "idlib", ar: "إدلب", en: "Idlib" },
  { code: "daraa", ar: "درعا", en: "Daraa" },
  { code: "homs", ar: "حمص", en: "Homs" },
  { code: "hama", ar: "حماة", en: "Hama" },
  { code: "latakia", ar: "اللاذقية", en: "Latakia" },
  { code: "tartus", ar: "طرطوس", en: "Tartus" },
  { code: "deir_ez_zor", ar: "دير الزور", en: "Deir ez-Zor" },
  { code: "raqqa", ar: "الرقة", en: "Raqqa" },
  { code: "hasakah", ar: "الحسكة", en: "Hasakah" },
  { code: "quneitra", ar: "القنيطرة", en: "Quneitra" },
  { code: "as_suwayda", ar: "السويداء", en: "As-Suwayda" },
  { code: "rif_dimashq", ar: "ريف دمشق", en: "Rif Dimashq" },
] as const;

export type SyrianCityCode = (typeof SYRIAN_CITIES)[number]["code"];

export function findSyrianCity(code: string) {
  return SYRIAN_CITIES.find((city) => city.code === code) ?? null;
}
