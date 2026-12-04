import type { ImageSourcePropType } from 'react-native';
import type { CatalogProduct } from '@workspace/api-client-react';
import { formatSypAmount, HONEYFLOW_CURRENCY } from '@workspace/api-client-react';

export type CatalogLocale = 'ar' | 'en';

export function getCatalogPricePresentation(
  product: CatalogProduct,
  locale: CatalogLocale,
  professionalAccess = false,
): { label: string; available: boolean } {
  const isArabic = locale === 'ar';
  const usesProfessionalPrice =
    professionalAccess || product.professionalPrice !== undefined;

  if (product.isSample) {
    return {
      label: isArabic ? 'السعر النهائي غير متاح' : 'Final price unavailable',
      available: false,
    };
  }

  const price = usesProfessionalPrice
    ? product.professionalPrice
    : product.retailPrice;
  if (
    product.priceCurrency !== HONEYFLOW_CURRENCY.code ||
    typeof price !== 'number' ||
    !Number.isFinite(price) ||
    price <= 0
  ) {
    return {
      label: usesProfessionalPrice
        ? isArabic
          ? 'السعر المهني غير متاح'
          : 'Professional price unavailable'
        : isArabic
          ? 'السعر غير متاح'
          : 'Price unavailable',
      available: false,
    };
  }

  return {
    label: formatSypAmount(price, locale),
    available: true,
  };
}

// Catalog images are stored by reference; placeholder keys intentionally render
// the neutral UI fallback until an admin uploads a public App Storage image.
export function resolveCatalogImage(
  imageRef?: string | null,
): ImageSourcePropType | null {
  if (!imageRef || imageRef.startsWith('placeholder:')) return null;
  if (/^https?:\/\//i.test(imageRef)) return { uri: imageRef };
  return null;
}

export const guestHomePromotion = {
  badgeAr: 'محتوى تجريبي',
  badgeEn: 'Sample content',
  titleAr: 'العروض قيد الإعداد',
  titleEn: 'Promotions are being prepared',
  descriptionAr: 'سيظهر المحتوى بعد اعتماده.',
  descriptionEn: 'Content will appear after approval.',
};
