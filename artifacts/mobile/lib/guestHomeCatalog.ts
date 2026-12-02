import type { ImageSourcePropType } from 'react-native';

export type HoneyCategoryId = 'sidr' | 'talah' | 'flowers' | 'manuka';

export type HoneyCategory = {
  id: HoneyCategoryId;
  nameAr: string;
  nameEn: string;
  icon:
    | 'flower'
    | 'pine-tree'
    | 'flower-tulip-outline'
    | 'plus-box-outline';
};

export type HoneyProduct = {
  id: string;
  nameAr: string;
  nameEn: string;
  image: ImageSourcePropType;
  descriptionAr: string;
  descriptionEn: string;
  categoryId: HoneyCategoryId;
  weight: number;
  weightUnit: 'g' | 'kg' | 'ml';
  originAr: string | null;
  originEn: string | null;
  retailPrice: number | null;
  availability: 'available' | 'unavailable' | 'draft';
  featured: boolean;
  popular?: boolean;
};

export const guestHomePromotion = {
  image: require('../assets/images/welcome-honey-pour.jpg'),
  badgeAr: 'عرض الموسم الجديد',
  badgeEn: 'New season offer',
  titleAr: 'خصم 15% على عسل السدر الجبلي',
  titleEn: '15% off mountain Sidr honey',
  descriptionAr: 'قطاف حديث مفحوص مخبريًا · شحن مبرد لجميع المدن',
  descriptionEn: 'Lab-tested harvest · chilled delivery nationwide',
};

export const honeyCategories: HoneyCategory[] = [
  { id: 'sidr', nameAr: 'السدر', nameEn: 'Sidr', icon: 'flower' },
  { id: 'talah', nameAr: 'الطلح', nameEn: 'Talah', icon: 'pine-tree' },
  {
    id: 'flowers',
    nameAr: 'الزهور',
    nameEn: 'Flowers',
    icon: 'flower-tulip-outline',
  },
  {
    id: 'manuka',
    nameAr: 'المانوكا',
    nameEn: 'Manuka',
    icon: 'plus-box-outline',
  },
];

// Temporary seed records. Replace this source with the shared catalog API when it is available.
export const sampleHoneyProducts: HoneyProduct[] = [
  {
    id: 'sidr-doani-500g',
    nameAr: 'عسل سدر دوعني',
    nameEn: 'Doani Sidr Honey',
    image: require('../assets/images/product-sidr-douani.jpg'),
    descriptionAr: 'عسل سدر طبيعي من دوعن، مختار بعناية.',
    descriptionEn: 'Carefully selected natural Sidr honey from Doan.',
    categoryId: 'sidr',
    weight: 500,
    weightUnit: 'g',
    originAr: 'دوعن · حضرموت',
    originEn: 'Doan · Hadhramaut',
    retailPrice: 185,
    availability: 'available',
    featured: true,
    popular: true,
  },
  {
    id: 'talah-hail-500g',
    nameAr: 'عسل طلح حائل',
    nameEn: 'Hail Talah Honey',
    image: require('../assets/images/product-talah-hail.jpg'),
    descriptionAr: 'عسل طلح طبيعي من منطقة حائل.',
    descriptionEn: 'Natural Talah honey harvested in Hail.',
    categoryId: 'talah',
    weight: 500,
    weightUnit: 'g',
    originAr: 'حائل',
    originEn: 'Hail',
    retailPrice: 145,
    availability: 'available',
    featured: true,
  },
];
