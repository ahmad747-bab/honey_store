import type { ImageSourcePropType } from 'react-native';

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
