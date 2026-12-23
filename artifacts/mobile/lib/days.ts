/** "3 أيام", "يومين", "15 يوم": Arabic counts days in four different ways. */
export function daysText(days: number, locale: 'ar' | 'en'): string {
  if (locale === 'en') return days === 1 ? '1 day' : `${days} days`;
  if (days === 1) return 'يوم واحد';
  if (days === 2) return 'يومين';
  return days >= 3 && days <= 10 ? `${days} أيام` : `${days} يوم`;
}

export function spoonsText(spoons: number, locale: 'ar' | 'en'): string {
  if (locale === 'en') return spoons === 1 ? '1 spoon a day' : `${spoons} spoons a day`;
  if (spoons === 1) return 'ملعقة باليوم';
  if (spoons === 2) return 'ملعقتين باليوم';
  return spoons <= 10 ? `${spoons} ملاعق باليوم` : `${spoons} ملعقة باليوم`;
}

export function ordersText(orders: number, locale: 'ar' | 'en'): string {
  if (locale === 'en') return orders === 1 ? '1 more order' : `${orders} more orders`;
  if (orders === 1) return 'طلب واحد';
  if (orders === 2) return 'طلبين';
  return orders <= 10 ? `${orders} طلبات` : `${orders} طلب`;
}
