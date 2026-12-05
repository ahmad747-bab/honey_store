import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { getGetOrderQueryKey, useGetOrder, useListMyOrders, type OrderDetails } from '@workspace/api-client-react';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import {
  Button, Card, EmptyState, ErrorState, LoadingState, SectionHeader, errorMessage, formatDate, formatSyp, s, useDir, type Locale,
} from './shared';

const statusLabels: Record<string, [string, string]> = {
  pending_confirmation: ['بانتظار التأكيد', 'Awaiting confirmation'],
  cancelled: ['ملغى', 'Cancelled'],
  fulfilled: ['مكتمل', 'Fulfilled'],
  unpaid: ['غير مدفوع', 'Unpaid'],
  paid: ['مدفوع', 'Paid'],
  failed: ['فشل الدفع', 'Payment failed'],
  refunded: ['مسترد', 'Refunded'],
};
const label = (k: string, ar: boolean) => (statusLabels[k] ? statusLabels[k][ar ? 0 : 1] : k);

function Pill({ text }: { text: string }) {
  const c = useOnboardingColors();
  return (
    <View style={{ backgroundColor: c.secondary, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 2 }}>
      <Text style={{ fontFamily: 'Cairo_600SemiBold', fontSize: 11, color: c.secondaryForeground }}>{text}</Text>
    </View>
  );
}

export function OrdersView({
  locale, enabled, page, onPage, onOpenOrder, onBack, onShop,
}: {
  locale: Locale; enabled: boolean; page: number; onPage: (p: number) => void;
  onOpenOrder: (id: string) => void; onBack: () => void; onShop: () => void;
}) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  const q = useListMyOrders({ page }, { query: { enabled } });
  return (
    <View style={{ gap: 14 }}>
      <SectionHeader locale={locale} title={d.t('طلباتي', 'My orders')} onBack={onBack} />
      {q.isLoading ? <LoadingState /> : q.isError ? (
        <ErrorState locale={locale} message={errorMessage(q.error, d.t('تعذر تحميل الطلبات.', 'Could not load orders.'))} onRetry={() => q.refetch()} />
      ) : !q.data || q.data.orders.length === 0 ? (
        <EmptyState locale={locale} icon="receipt-text-outline" title={d.t(page > 1 ? 'لا مزيد من الطلبات' : 'لا توجد طلبات بعد', page > 1 ? 'No more orders' : 'No orders yet')}
          body={d.t('عندما تُتم طلبًا سيظهر هنا مع حالته.', 'Orders you place will appear here with their status.')}
          action={page > 1 ? <Button label={d.t('الصفحة الأولى', 'First page')} onPress={() => onPage(1)} variant="outline" testID="orders-first" /> : <Button label={d.t('تصفح المنتجات', 'Browse products')} onPress={onShop} testID="orders-shop" />} />
      ) : (
        <>
          <Card>
            {q.data.orders.map((o, i) => (
              <Pressable key={o.id} accessibilityRole="button" onPress={() => onOpenOrder(o.id)} testID={`order-row-${o.id}`}
                style={{ padding: 16, gap: 6, borderBottomWidth: i === q.data.orders.length - 1 ? 0 : 1, borderBottomColor: c.border }}>
                <View style={{ flexDirection: d.row, justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={[s.sectionTitle, { marginBottom: 0, color: c.foreground }]}>{o.reference}</Text>
                  <MaterialCommunityIcons name={d.chevron} size={18} color={c.foreground} />
                </View>
                <View style={{ flexDirection: d.row, gap: 6, flexWrap: 'wrap' }}>
                  <Pill text={label(o.status, d.isArabic)} />
                  <Pill text={label(o.paymentStatus, d.isArabic)} />
                </View>
                <View style={{ flexDirection: d.row, justifyContent: 'space-between' }}>
                  <Text style={[s.body, { color: c.mutedForeground }]}>{formatDate(o.createdAt, locale)}</Text>
                  <Text style={[s.body, { color: c.foreground, fontFamily: 'Cairo_700Bold' }]}>{formatSyp(o.totalSyp, locale)}</Text>
                </View>
              </Pressable>
            ))}
          </Card>
          <View style={{ flexDirection: d.row, gap: 10, alignItems: 'center' }}>
            <View style={{ flex: 1 }}><Button label={d.t('السابق', 'Previous')} onPress={() => onPage(page - 1)} disabled={page <= 1 || q.isFetching} variant="outline" testID="orders-prev" /></View>
            <Text style={[s.body, { color: c.mutedForeground }]}>{page}</Text>
            <View style={{ flex: 1 }}><Button label={d.t('التالي', 'Next')} onPress={() => onPage(page + 1)} disabled={!q.data.hasMore || q.isFetching} variant="outline" testID="orders-next" /></View>
          </View>
        </>
      )}
    </View>
  );
}

function Line({ locale, k, v, bold }: { locale: Locale; k: string; v: string; bold?: boolean }) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  return (
    <View style={{ flexDirection: d.row, justifyContent: 'space-between', gap: 10 }}>
      <Text style={[s.body, { color: c.mutedForeground }]}>{k}</Text>
      <Text style={[s.body, { color: c.foreground, flexShrink: 1, textAlign: d.isArabic ? 'left' : 'right', fontFamily: bold ? 'Cairo_700Bold' : 'Cairo_400Regular' }]}>{v}</Text>
    </View>
  );
}

function OrderBody({ locale, o }: { locale: Locale; o: OrderDetails }) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  const a = o.address;
  return (
    <>
      <Card style={{ padding: 16, gap: 6 }}>
        <Line locale={locale} k={d.t('المرجع', 'Reference')} v={o.reference} bold />
        <Line locale={locale} k={d.t('التاريخ', 'Date')} v={formatDate(o.createdAt, locale)} />
        <Line locale={locale} k={d.t('الحالة', 'Status')} v={label(o.status, d.isArabic)} />
        <Line locale={locale} k={d.t('الدفع', 'Payment')} v={`${d.isArabic ? o.paymentMethodNameAr : o.paymentMethodNameEn} - ${label(o.paymentStatus, d.isArabic)}`} />
        <Line locale={locale} k={d.t('التوصيل', 'Delivery')} v={d.isArabic ? o.deliveryMethodNameAr : o.deliveryMethodNameEn} />
      </Card>
      <Card style={{ padding: 16, gap: 10 }}>
        <Text style={[s.sectionTitle, { color: c.foreground, textAlign: d.textAlign }]}>{d.t(`المنتجات (${o.itemCount})`, `Items (${o.itemCount})`)}</Text>
        {o.items.map((it, i) => (
          <Line key={`${it.slug}-${i}`} locale={locale} k={`${d.isArabic ? it.nameAr : it.nameEn} x${it.quantity}`} v={formatSyp(it.lineTotalSyp, locale)} />
        ))}
      </Card>
      <Card style={{ padding: 16, gap: 6 }}>
        <Line locale={locale} k={d.t('المجموع الفرعي', 'Subtotal')} v={formatSyp(o.subtotalSyp, locale)} />
        <Line locale={locale} k={d.t('رسوم التوصيل', 'Delivery fee')} v={formatSyp(o.deliveryFeeSyp, locale)} />
        {Number(o.discountSyp) > 0 ? <Line locale={locale} k={d.t('الخصم', 'Discount')} v={formatSyp(o.discountSyp, locale)} /> : null}
        <Line locale={locale} k={d.t('الإجمالي', 'Total')} v={formatSyp(o.totalSyp, locale)} bold />
      </Card>
      <Card style={{ padding: 16, gap: 4 }}>
        <Text style={[s.sectionTitle, { color: c.foreground, textAlign: d.textAlign }]}>{o.pickupLocation ? d.t('موقع الاستلام', 'Pickup location') : d.t('عنوان التوصيل', 'Delivery address')}</Text>
        {o.pickupLocation ? (
          <Text style={[s.body, { color: c.foreground, textAlign: d.textAlign }]}>
            {d.isArabic ? `${o.pickupLocation.nameAr} - ${o.pickupLocation.addressAr}` : `${o.pickupLocation.nameEn} - ${o.pickupLocation.addressEn}`}
          </Text>
        ) : null}
        <Text style={[s.body, { color: c.foreground, textAlign: d.textAlign }]}>{a.recipientName} - {a.phone}</Text>
        <Text style={[s.body, { color: c.mutedForeground, textAlign: d.textAlign }]}>
          {[d.isArabic ? a.cityAr : a.cityEn, a.area, a.street, a.buildingApartment].filter(Boolean).join(d.isArabic ? '، ' : ', ')}
        </Text>
      </Card>
    </>
  );
}

export function OrderDetailView({ locale, enabled, orderId, onBack }: { locale: Locale; enabled: boolean; orderId: string | null; onBack: () => void }) {
  const d = useDir(locale);
  const id = orderId ?? '';
  const validId = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
  const q = useGetOrder(id, { query: { enabled: enabled && validId, queryKey: getGetOrderQueryKey(id), retry: false } });
  return (
    <View style={{ gap: 14 }}>
      <SectionHeader locale={locale} title={d.t('تفاصيل الطلب', 'Order details')} onBack={onBack} />
      {!validId ? (
        <EmptyState locale={locale} icon="file-search-outline" title={d.t('لم يتم تحديد طلب', 'No order selected')} body={d.t('ارجع إلى قائمة طلباتك واختر طلبًا.', 'Go back to your orders and pick one.')} />
      ) : q.isLoading ? <LoadingState /> : q.isError || !q.data ? (
        <ErrorState locale={locale} message={errorMessage(q.error, d.t('تعذر تحميل الطلب أو أنه غير متاح لحسابك.', 'Could not load this order, or it is not available to your account.'))} onRetry={() => q.refetch()} />
      ) : <OrderBody locale={locale} o={q.data} />}
    </View>
  );
}
