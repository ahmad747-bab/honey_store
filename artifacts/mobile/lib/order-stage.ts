import type { MaterialCommunityIcons } from '@expo/vector-icons';
import type { OrderStage } from '@workspace/api-client-react';
import type { ComponentProps } from 'react';

type Icon = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** The store's own order stages, as shown on the website's "My orders". */
export const orderStages: Array<{ id: OrderStage; ar: string; en: string; icon: Icon }> = [
  { id: 'pending', ar: 'استلمناه', en: 'Received', icon: 'clipboard-text-clock-outline' },
  { id: 'confirmed', ar: 'تأكّد', en: 'Confirmed', icon: 'check-decagram-outline' },
  { id: 'preparing', ar: 'عم يتجهّز', en: 'Preparing', icon: 'package-variant' },
  { id: 'out_for_delivery', ar: 'بالطريق', en: 'On the way', icon: 'truck-delivery-outline' },
  { id: 'delivered', ar: 'وصل', en: 'Delivered', icon: 'home-heart' },
];

export function orderStageLabel(stage: OrderStage, locale: 'ar' | 'en'): string {
  if (stage === 'cancelled') return locale === 'ar' ? 'ملغى' : 'Cancelled';
  const found = orderStages.find((item) => item.id === stage) ?? orderStages[0];
  return locale === 'ar' ? found.ar : found.en;
}
