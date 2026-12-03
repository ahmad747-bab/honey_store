import type { ImageSourcePropType } from 'react-native';

// Bundled keys keep the current product photos available without storing image
// bytes in PostgreSQL. Public HTTPS URLs can be supplied by future object storage.
const bundledProductImages: Record<string, ImageSourcePropType> = {
  'asset:product-sidr-doani': require('../assets/images/product-sidr-douani.jpg'),
  'asset:product-talah-hail': require('../assets/images/product-talah-hail.jpg'),
};

export function resolveHoneyProductImage(
  imageRef?: string | null,
): ImageSourcePropType | null {
  if (!imageRef) return null;
  const bundledImage = bundledProductImages[imageRef];
  if (bundledImage) return bundledImage;
  if (/^https?:\/\//i.test(imageRef)) return { uri: imageRef };
  return null;
}

export const guestHomePromotion = {
  image: require('../assets/images/welcome-honey-pour.jpg'),
  badgeAr: 'عرض الموسم الجديد',
  badgeEn: 'New season offer',
  titleAr: 'خصم 15% على عسل السدر الجبلي',
  titleEn: '15% off mountain Sidr honey',
  descriptionAr: 'قطاف حديث مفحوص مخبريًا · شحن مبرد لجميع المدن',
  descriptionEn: 'Lab-tested harvest · chilled delivery nationwide',
};
