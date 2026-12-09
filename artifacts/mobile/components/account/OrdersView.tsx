import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  getGetOrderQueryKey,
  getListMyOrdersQueryKey,
  useGetOrder,
  useListMyOrders,
  type ListMyOrdersParams,
  type MyOrder,
  type OrderDetails,
  type OrderStatus,
} from '@workspace/api-client-react';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { resolveCatalogImage } from '@/lib/guestHomeCatalog';
import {
  Button, Card, EmptyState, ErrorState, LoadingState, Notice, SectionHeader, errorMessage, formatDate, formatSyp, s, useDir, type Locale,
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

type OrderFilter = 'all' | 'processing' | 'delivery' | 'completed';

const orderFilters: Array<{ id: OrderFilter; ar: string; en: string; status?: OrderStatus }> = [
  { id: 'all', ar: 'الكل', en: 'All' },
  { id: 'processing', ar: 'قيد المعالجة', en: 'Processing', status: 'pending_confirmation' },
  { id: 'delivery', ar: 'قيد التوصيل', en: 'In delivery' },
  { id: 'completed', ar: 'مكتمل', en: 'Completed', status: 'fulfilled' },
];

function StatusBadge({ status, locale }: { status: OrderStatus; locale: Locale }) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  const isPending = status === 'pending_confirmation';
  const isFulfilled = status === 'fulfilled';
  const color = isPending ? c.accentForeground : isFulfilled ? c.successForeground : c.secondaryForeground;
  const backgroundColor = isPending ? c.accent : isFulfilled ? c.success : c.secondary;
  return (
    <View style={{ backgroundColor, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 }}>
      <Text style={{ fontFamily: 'Cairo_600SemiBold', fontSize: 11, color, writingDirection: d.writingDirection }}>
        {status === 'pending_confirmation'
          ? d.t('قيد المعالجة', 'Processing')
          : status === 'fulfilled'
            ? d.t('مكتمل', 'Completed')
            : d.t('ملغى', 'Cancelled')}
      </Text>
    </View>
  );
}

function PreviewThumb({ name, imageRef, testID }: { name: string; imageRef: string | null; testID: string }) {
  const c = useOnboardingColors();
  const image = resolveCatalogImage(imageRef);
  return (
    <View
      accessible
      accessibilityLabel={name}
      style={[orderStyles.thumb, { backgroundColor: c.muted, borderColor: c.border }]}
      testID={testID}
    >
      {image ? (
        <Image source={image} resizeMode="cover" style={orderStyles.thumbImage} accessibilityLabel={name} />
      ) : (
        <MaterialCommunityIcons name="image-outline" size={21} color={c.mutedForeground} />
      )}
    </View>
  );
}

function OrderCard({ order, locale, onOpenOrder }: { order: MyOrder; locale: Locale; onOpenOrder: (id: string) => void }) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  const preview = order.previewItems.slice(0, 2);
  const previewedCount = preview.reduce((sum, item) => sum + item.quantity, 0);
  return (
    <Card style={orderStyles.orderCard}>
      <View style={[orderStyles.orderTop, { flexDirection: d.row }]}>
        <View style={{ flex: 1, gap: 3, alignItems: d.isArabic ? 'flex-end' : 'flex-start' }}>
          <Text
            style={[orderStyles.reference, { color: c.foreground, writingDirection: 'ltr' }]}
            selectable
            testID={`order-reference-${order.id}`}
          >
            {order.reference}
          </Text>
          <Text style={[orderStyles.meta, { color: c.mutedForeground, textAlign: d.textAlign, writingDirection: d.writingDirection }]}>
            {formatDate(order.createdAt, locale)} · {d.t(`${order.itemCount} منتجات`, `${order.itemCount} ${order.itemCount === 1 ? 'item' : 'items'}`)}
          </Text>
        </View>
        <StatusBadge status={order.status} locale={locale} />
      </View>
      <View style={[orderStyles.rule, { backgroundColor: c.border }]} />
      <View style={[orderStyles.orderBottom, { flexDirection: d.row }]}>
        <View style={[orderStyles.preview, { flexDirection: d.row }]}>
          {preview.map((item, index) => (
            <PreviewThumb
              key={`${order.id}-${index}`}
              name={d.isArabic ? item.nameAr : item.nameEn}
              imageRef={item.imageRef}
              testID={`order-image-${order.id}-${index}`}
            />
          ))}
          {order.itemCount > previewedCount ? (
            <View style={[orderStyles.moreItems, { backgroundColor: c.muted }]}>
              <Text style={[orderStyles.moreItemsText, { color: c.mutedForeground }]}>+{order.itemCount - previewedCount}</Text>
            </View>
          ) : null}
          <View style={{ gap: 1, flexShrink: 1, alignItems: d.isArabic ? 'flex-end' : 'flex-start' }}>
            {preview.map((item, index) => (
              <Text
                key={`${order.id}-name-${index}`}
                numberOfLines={1}
                style={[orderStyles.productName, { color: c.mutedForeground, textAlign: d.textAlign, writingDirection: d.writingDirection }]}
              >
                {d.isArabic ? item.nameAr : item.nameEn}{item.quantity > 1 ? ` ×${item.quantity}` : ''}
              </Text>
            ))}
          </View>
        </View>
        <Text style={[orderStyles.total, { color: c.foreground, writingDirection: d.isArabic ? 'rtl' : 'ltr' }]} testID={`order-total-${order.id}`}>
          {formatSyp(order.totalSyp, locale)}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={d.t(`عرض تفاصيل الطلب ${order.reference}`, `View details for order ${order.reference}`)}
        onPress={() => onOpenOrder(order.id)}
        testID={`order-details-${order.id}`}
        style={({ pressed }) => [
          orderStyles.detailsButton,
          { backgroundColor: pressed ? c.muted : c.card, borderColor: c.border, flexDirection: d.row },
        ]}
      >
        <Text style={[orderStyles.detailsLabel, { color: c.foreground }]}>{d.t('عرض التفاصيل', 'View details')}</Text>
        <MaterialCommunityIcons name={d.chevron} size={17} color={c.foreground} />
      </Pressable>
    </Card>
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
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<OrderFilter>('all');

  useEffect(() => {
    const timer = setTimeout(() => {
      const next = searchInput.trim();
      setSearch((current) => {
        if (current !== next) onPage(1);
        return next;
      });
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput, onPage]);

  const selectedFilter = orderFilters.find((item) => item.id === filter);
  const params: ListMyOrdersParams = {
    page,
    ...(search ? { search } : {}),
    ...(selectedFilter?.status ? { status: selectedFilter.status } : {}),
  };
  const q = useListMyOrders(params, {
    query: { enabled, queryKey: getListMyOrdersQueryKey(params), retry: false },
  });
  const hasCriteria = Boolean(search || selectedFilter?.status);
  const orders = q.data?.orders ?? [];

  return (
    <View style={{ gap: 14 }}>
      <SectionHeader
        locale={locale}
        title={d.t('طلباتي', 'My orders')}
        onBack={onBack}
        action={(
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={d.t('تحديث الطلبات', 'Refresh orders')}
            accessibilityState={{ busy: q.isFetching }}
            disabled={q.isFetching}
            onPress={() => q.refetch()}
            hitSlop={8}
            style={orderStyles.refreshButton}
            testID="orders-refresh"
          >
            <MaterialCommunityIcons name="refresh" size={19} color={c.primary} />
          </Pressable>
        )}
      />

      <View style={[orderStyles.searchBox, { borderColor: c.border, backgroundColor: c.card, flexDirection: d.row }]}>
        <MaterialCommunityIcons name="magnify" size={21} color={c.mutedForeground} />
        <TextInput
          value={searchInput}
          onChangeText={setSearchInput}
          placeholder={d.t('ابحث برقم الطلب أو المنتج...', 'Search order or product...')}
          placeholderTextColor={c.mutedForeground}
          accessibilityLabel={d.t('البحث في الطلبات', 'Search orders')}
          returnKeyType="search"
          autoCorrect={false}
          style={[orderStyles.searchInput, { color: c.foreground, textAlign: d.textAlign, writingDirection: d.writingDirection }]}
          testID="orders-search"
        />
        {searchInput.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={d.t('مسح البحث', 'Clear search')}
            onPress={() => setSearchInput('')}
            hitSlop={8}
            testID="orders-search-clear"
          >
            <MaterialCommunityIcons name="close-circle" size={19} color={c.mutedForeground} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[orderStyles.filterList, { flexDirection: d.row }]}
        accessibilityLabel={d.t('تصفية الطلبات حسب الحالة', 'Filter orders by status')}
        testID="orders-filters"
      >
        {orderFilters.map((item) => {
          const selected = filter === item.id;
          const unavailable = item.id === 'delivery';
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityState={{ selected, disabled: unavailable }}
              accessibilityLabel={unavailable
                ? d.t('قيد التوصيل، غير متاح لأن حالة التوصيل غير متتبعة بعد', 'In delivery, unavailable because delivery status is not tracked yet')
                : d.t(item.ar, item.en)}
              disabled={unavailable}
              onPress={() => {
                if (!unavailable && filter !== item.id) {
                  setFilter(item.id);
                  onPage(1);
                }
              }}
              style={[
                orderStyles.filterChip,
                {
                  backgroundColor: selected ? c.foreground : c.card,
                  borderColor: selected ? c.foreground : c.border,
                  opacity: unavailable ? 0.55 : 1,
                },
              ]}
              testID={`orders-filter-${item.id}`}
            >
              <Text style={[orderStyles.filterText, { color: selected ? c.card : c.foreground }]}>{d.t(item.ar, item.en)}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {q.isFetching && q.data ? (
        <View style={[orderStyles.fetchingHint, { flexDirection: d.row }]}>
          <View style={[orderStyles.fetchingDot, { backgroundColor: c.primary }]} />
          <Text style={[orderStyles.fetchingText, { color: c.mutedForeground }]}>{d.t('يتم تحديث النتائج', 'Updating results')}</Text>
        </View>
      ) : null}

      {filter === 'delivery' ? (
        <Notice locale={locale} text={d.t('حالة قيد التوصيل غير متتبعة في النظام بعد.', 'In-delivery status is not tracked by the system yet.')} />
      ) : null}

      {q.isLoading ? <LoadingState /> : q.isError ? (
        <ErrorState locale={locale} message={errorMessage(q.error, d.t('تعذر تحميل الطلبات.', 'Could not load orders.'))} onRetry={() => q.refetch()} />
      ) : orders.length === 0 ? (
        hasCriteria ? (
          <EmptyState
            locale={locale}
            icon="text-search"
            title={d.t(search ? 'لا توجد نتائج' : 'لا توجد طلبات بهذه الحالة', search ? 'No results found' : 'No orders in this status')}
            body={d.t('جرّب تغيير كلمات البحث أو اختيار حالة أخرى.', 'Try another search or choose a different status.')}
            action={<Button label={d.t('مسح عوامل التصفية', 'Clear filters')} onPress={() => { setSearchInput(''); setSearch(''); setFilter('all'); onPage(1); }} variant="outline" testID="orders-clear-filters" />}
          />
        ) : (
          <EmptyState
            locale={locale}
            icon="receipt-text-outline"
            title={d.t('لا توجد طلبات بعد', 'No orders yet')}
            body={d.t('عندما تُتم طلبًا سيظهر هنا مع حالته.', 'Orders you place will appear here with their status.')}
            action={<Button label={d.t('تصفح المنتجات', 'Browse products')} onPress={onShop} testID="orders-shop" />}
          />
        )
      ) : (
        <>
          <View style={{ gap: 12 }} testID="orders-list">
            {orders.map((order) => <OrderCard key={order.id} order={order} locale={locale} onOpenOrder={onOpenOrder} />)}
          </View>
          <View style={[orderStyles.pagination, { flexDirection: d.row }]}>
            <View style={{ flex: 1 }}>
              <Button label={d.t('السابق', 'Previous')} onPress={() => onPage(page - 1)} disabled={page <= 1 || q.isFetching} variant="outline" testID="orders-prev" />
            </View>
            <Text style={[s.body, { color: c.mutedForeground }]}>{d.t(`صفحة ${page}`, `Page ${page}`)}</Text>
            <View style={{ flex: 1 }}>
              <Button label={d.t('التالي', 'Next')} onPress={() => onPage(page + 1)} disabled={!q.data?.hasMore || q.isFetching} variant="outline" testID="orders-next" />
            </View>
          </View>
        </>
      )}
    </View>
  );
}

const orderStyles = StyleSheet.create({
  refreshButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  searchBox: { minHeight: 50, borderWidth: StyleSheet.hairlineWidth, borderRadius: 16, alignItems: 'center', gap: 10, paddingHorizontal: 14 },
  searchInput: { flex: 1, minHeight: 48, paddingVertical: 0, fontFamily: 'Cairo_400Regular', fontSize: 13 },
  filterList: { gap: 8, paddingVertical: 2, alignItems: 'center' },
  filterChip: { minHeight: 38, borderWidth: StyleSheet.hairlineWidth, borderRadius: 999, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  filterText: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  orderCard: { padding: 15, gap: 12, borderRadius: 22 },
  orderTop: { alignItems: 'center', gap: 10 },
  reference: { fontFamily: 'Cairo_700Bold', fontSize: 15 },
  meta: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 18 },
  rule: { height: StyleSheet.hairlineWidth, width: '100%' },
  orderBottom: { alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 48 },
  preview: { alignItems: 'center', gap: 7, flex: 1, minWidth: 0 },
  thumb: { width: 43, height: 43, borderRadius: 13, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  thumbImage: { width: '100%', height: '100%' },
  moreItems: { minWidth: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  moreItemsText: { fontFamily: 'Cairo_600SemiBold', fontSize: 11 },
  productName: { maxWidth: 120, fontFamily: 'Cairo_400Regular', fontSize: 10 },
  total: { fontFamily: 'Cairo_700Bold', fontSize: 13, flexShrink: 0 },
  detailsButton: { minHeight: 40, borderWidth: StyleSheet.hairlineWidth, borderRadius: 13, alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 13, alignSelf: 'flex-start' },
  detailsLabel: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  fetchingHint: { alignItems: 'center', gap: 7, alignSelf: 'flex-end', minHeight: 16 },
  fetchingDot: { width: 6, height: 6, borderRadius: 3 },
  fetchingText: { fontFamily: 'Cairo_400Regular', fontSize: 10 },
  pagination: { gap: 10, alignItems: 'center' },
});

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
