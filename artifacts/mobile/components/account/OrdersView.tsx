import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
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
import { CartActionError, useCart } from '@/providers/CartProvider';
import { cartAddSuccessMessage, logCartActionFailure } from '@/lib/cart-errors';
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

function DetailLine({ locale, title, value, emphasis = false }: { locale: Locale; title: string; value: string; emphasis?: boolean }) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  return (
    <View style={[detailStyles.line, { flexDirection: d.row }]}>
      <Text style={[s.body, { color: c.mutedForeground, textAlign: d.textAlign, flexShrink: 0 }]}>{title}</Text>
      <Text selectable style={[s.body, { color: c.foreground, flexShrink: 1, textAlign: d.isArabic ? 'left' : 'right', fontFamily: emphasis ? 'Cairo_700Bold' : 'Cairo_400Regular' }]}>{value}</Text>
    </View>
  );
}

function ProductRow({ locale, item, index }: { locale: Locale; item: OrderDetails['items'][number]; index: number }) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  const title = d.isArabic ? item.nameAr : item.nameEn;
  const image = resolveCatalogImage(item.imageRef);
  const [imageFailed, setImageFailed] = useState(false);
  useEffect(() => setImageFailed(false), [item.imageRef]);
  return (
    <View style={[detailStyles.productRow, { flexDirection: d.row }]} testID={`order-detail-item-${index}`}>
      <View style={[detailStyles.productImage, { backgroundColor: c.muted, borderColor: c.border }]}>
        {image && !imageFailed ? <Image source={image} resizeMode="cover" style={detailStyles.productImageFill} accessibilityLabel={title} onError={() => setImageFailed(true)} /> : <MaterialCommunityIcons name="image-outline" size={24} color={c.mutedForeground} accessibilityLabel={d.t('الصورة غير متاحة', 'Image unavailable')} />}
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Text numberOfLines={2} style={[detailStyles.productTitle, { color: c.foreground, textAlign: d.textAlign, writingDirection: d.writingDirection }]}>{title}</Text>
        <Text style={[s.body, { color: c.mutedForeground, fontSize: 11, textAlign: d.textAlign, writingDirection: d.writingDirection }]}>{d.t(`الكمية ${item.quantity}`, `Qty ${item.quantity}`)} · {formatSyp(item.unitPriceSyp, locale)} {d.t('للوحدة', 'each')}</Text>
      </View>
      <Text style={[detailStyles.productTotal, { color: c.foreground, writingDirection: 'ltr' }]}>{formatSyp(item.lineTotalSyp, locale)}</Text>
    </View>
  );
}

function orderStatusCopy(status: OrderDetails['status'], locale: Locale) {
  const ar = locale === 'ar';
  if (status === 'fulfilled') return ar ? 'مكتمل' : 'Fulfilled';
  if (status === 'cancelled') return ar ? 'ملغى' : 'Cancelled';
  return ar ? 'بانتظار التأكيد' : 'Awaiting confirmation';
}

function formatOrderDateTime(value: string, locale: Locale): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return formatDate(value, locale);
  try {
    return date.toLocaleString(locale === 'ar' ? 'ar-SY-u-nu-latn' : 'en-GB', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return formatDate(value, locale);
  }
}

function paymentStatusCopy(status: OrderDetails['paymentStatus'], locale: Locale) {
  const ar = locale === 'ar';
  const values = {
    unpaid: ar ? 'غير مدفوع' : 'Unpaid',
    paid: ar ? 'مدفوع' : 'Paid',
    failed: ar ? 'فشل الدفع' : 'Payment failed',
    refunded: ar ? 'مسترد' : 'Refunded',
  };
  return values[status];
}

function OrderProgress({ status, locale }: { status: OrderDetails['status']; locale: Locale }) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  const cancelled = status === 'cancelled';
  const fulfilled = status === 'fulfilled';
  const stages = [
    d.t('تم التسجيل', 'Recorded'),
    fulfilled ? d.t('مكتمل', 'Fulfilled') : cancelled ? d.t('ملغى', 'Cancelled') : d.t('بانتظار التأكيد', 'Awaiting confirmation'),
  ];
  return (
    <View accessibilityLabel={d.t(`حالة الطلب: ${orderStatusCopy(status, locale)}`, `Order status: ${orderStatusCopy(status, locale)}`)} style={{ gap: 9 }} testID="order-progress">
      <View style={[detailStyles.progressBars, { flexDirection: d.row }]}>
        <View style={[detailStyles.progressBar, { backgroundColor: cancelled ? c.destructive : c.primary }]} />
        <View style={[detailStyles.progressBar, { backgroundColor: fulfilled ? c.success : cancelled ? c.destructive : c.border }]} />
      </View>
      <View style={[detailStyles.progressLabels, { flexDirection: d.row }]}>
        {stages.map((stage, index) => (
          <Text key={stage} style={[detailStyles.progressLabel, { color: cancelled ? c.destructive : (index === 0 || fulfilled) ? c.foreground : c.mutedForeground, textAlign: index === 0 ? d.textAlign : (d.isArabic ? 'left' : 'right'), flex: 1 }]}>{stage}</Text>
        ))}
      </View>
      <Text style={[s.body, { color: c.mutedForeground, textAlign: d.textAlign, fontSize: 11 }]}>
        {cancelled
          ? d.t('تم تسجيل إلغاء الطلب.', 'The order is recorded as cancelled.')
          : fulfilled
            ? d.t('تم تسجيل اكتمال الطلب.', 'The order is recorded as fulfilled.')
            : d.t('هذا هو آخر وضع مسجل؛ لا توجد مراحل تجهيز أو توصيل مؤكدة.', 'This is the latest recorded state; no preparation or delivery stages are confirmed.')}
      </Text>
    </View>
  );
}

type ReorderOutcome = { name: string; message: string; added: boolean };

function getReorderReason(error: unknown, locale: Locale): string {
  const ar = locale === 'ar';
  const code = error instanceof CartActionError ? error.code : (() => {
    const data = error && typeof error === 'object' && 'data' in error ? error.data : null;
    return data && typeof data === 'object' && 'code' in data ? String(data.code) : '';
  })();
  if (['PRICE_CHANGED', 'CART_PRICE_CHANGED'].includes(code)) return ar ? 'تغيّر السعر؛ لم تتم إضافته. راجع السعر في السلة قبل المتابعة.' : 'Price changed; not added. Review the current price in your cart before continuing.';
  if (['OUT_OF_STOCK', 'INSUFFICIENT_STOCK'].includes(code)) return ar ? 'الكمية المطلوبة غير متوفرة حاليًا.' : 'The requested quantity is not currently in stock.';
  if (['PRODUCT_UNAVAILABLE', 'PRODUCT_NOT_FOUND', 'PRODUCT_INACTIVE'].includes(code)) return ar ? 'المنتج غير متاح حاليًا.' : 'This product is currently unavailable.';
  if (code === 'PRICE_UNVERIFIED' || code === 'PRICE_UNAVAILABLE') return ar ? 'السعر الحالي غير متاح للتحقق.' : 'A current price could not be verified.';
  return ar ? 'تعذرت الإضافة؛ لم يتغير الطلب السابق.' : 'Could not add this item; the original order is unchanged.';
}

function isPriceChangeError(error: unknown): boolean {
  const code = error instanceof CartActionError ? error.code : (() => {
    const data = error && typeof error === 'object' && 'data' in error ? error.data : null;
    return data && typeof data === 'object' && 'code' in data ? String(data.code) : '';
  })();
  return code === 'PRICE_CHANGED' || code === 'CART_PRICE_CHANGED';
}

export function OrderDetailView({
  locale, enabled, orderId, onBack, onCart, onHelp, onTrack,
}: {
  locale: Locale; enabled: boolean; orderId: string | null; onBack: () => void;
  onCart: () => void; onHelp: (orderReference?: string) => void; onTrack: (orderId: string) => void;
}) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  const cart = useCart();
  const id = orderId ?? '';
  const validId = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
  const q = useGetOrder(id, { query: { enabled: enabled && validId, queryKey: getGetOrderQueryKey(id), retry: false } });
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const [outcomes, setOutcomes] = useState<ReorderOutcome[] | null>(null);
  const [addedCount, setAddedCount] = useState(0);
  const [needsPriceReview, setNeedsPriceReview] = useState(false);
  const order = q.data;

  const reorder = async () => {
    if (!order || running.current) return;
    running.current = true;
    setBusy(true);
    setOutcomes(null);
    setAddedCount(0);
    setNeedsPriceReview(false);
    const results: ReorderOutcome[] = [];
    let added = 0;
    let priceReviewRequired = false;
    for (const item of order.items) {
      const name = d.isArabic ? item.nameAr : item.nameEn;
      if (!item.productId) {
        results.push({ name, message: d.t('لا يوجد معرّف منتج محفوظ؛ تم تخطيه.', 'No product ID was saved; skipped.'), added: false });
        continue;
      }
      try {
        const action = await cart.addProduct(item.productId, item.quantity);
        added += 1;
        results.push({
          name,
          message: cartAddSuccessMessage(action, locale),
          added: true,
        });
      } catch (error) {
        logCartActionFailure(error, 'reorder-product');
        if (isPriceChangeError(error)) priceReviewRequired = true;
        results.push({ name, message: getReorderReason(error, locale), added: false });
      }
    }
    setOutcomes(results);
    setAddedCount(added);
    setNeedsPriceReview(priceReviewRequired);
    setBusy(false);
    running.current = false;
  };

  const footer = order && order.status !== 'cancelled' ? (
    <View style={[detailStyles.footer, { backgroundColor: c.background, borderTopColor: c.border }]}>
      <Button label={d.t('تتبع الطلب', 'Track order')} onPress={() => onTrack(order.id)} icon="map-marker-path" testID="order-detail-track" />
    </View>
  ) : null;

  return (
    <View style={{ flex: 1, minHeight: 0 }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={detailStyles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={undefined}
      >
        <SectionHeader locale={locale} title={d.t('تفاصيل الطلب', 'Order details')} onBack={onBack}
          action={order ? <Pressable accessibilityRole="button" accessibilityLabel={d.t('تحديث الطلب', 'Refresh order')} accessibilityState={{ busy: q.isFetching }} disabled={q.isFetching} onPress={() => void q.refetch()} style={detailStyles.refresh} testID="order-detail-refresh"><MaterialCommunityIcons name="refresh" size={20} color={c.primary} /></Pressable> : null}
        />
        {!validId ? (
          <EmptyState locale={locale} icon="file-search-outline" title={d.t('لم يتم تحديد طلب', 'No order selected')} body={d.t('ارجع إلى قائمة طلباتك واختر طلبًا.', 'Go back to your orders and pick one.')} />
        ) : q.isLoading ? <LoadingState /> : q.isError || !order ? (
          <ErrorState locale={locale} message={errorMessage(q.error, d.t('تعذر تحميل الطلب أو أنه غير متاح لحسابك.', 'Could not load this order, or it is not available to your account.'))} onRetry={() => void q.refetch()} />
        ) : (
          <View style={{ gap: 12 }}>
            {q.isFetching ? <Text accessibilityRole="alert" style={[s.body, { color: c.mutedForeground, textAlign: d.textAlign }]}>{d.t('جارٍ تحديث الحالة…', 'Refreshing order…')}</Text> : null}
            <Card style={detailStyles.summaryCard}>
              <View style={[detailStyles.summaryHead, { flexDirection: d.row }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[detailStyles.eyebrow, { color: c.mutedForeground, textAlign: d.textAlign }]}>{d.t('رقم الطلب', 'ORDER REFERENCE')}</Text>
                  <Text selectable style={[detailStyles.reference, { color: c.foreground, textAlign: d.textAlign }]}>{order.reference}</Text>
                  <Text style={[s.body, { color: c.mutedForeground, textAlign: d.textAlign, fontSize: 11 }]}>{formatOrderDateTime(order.createdAt, locale)}</Text>
                </View>
                <View style={[detailStyles.statusPill, { backgroundColor: order.status === 'cancelled' ? c.secondary : order.status === 'fulfilled' ? c.success : c.accent }]}>
                  <Text style={[detailStyles.statusText, { color: order.status === 'cancelled' ? c.destructive : order.status === 'fulfilled' ? c.successForeground : c.accentForeground }]}>{orderStatusCopy(order.status, locale)}</Text>
                </View>
              </View>
              <View style={[detailStyles.separator, { backgroundColor: c.border }]} />
              <OrderProgress status={order.status} locale={locale} />
            </Card>

            <Card style={detailStyles.sectionCard}>
              <Text style={[s.sectionTitle, { color: c.foreground, textAlign: d.textAlign }]}>{d.t(`المنتجات · ${order.items.length}`, `Products · ${order.items.length}`)}</Text>
              {order.items.length ? order.items.map((item, index) => <ProductRow key={`${item.slug}-${index}`} locale={locale} item={item} index={index} />) : <Text style={[s.body, { color: c.mutedForeground, textAlign: d.textAlign }]}>{d.t('لا توجد منتجات مسجلة لهذا الطلب.', 'No recorded products for this order.')}</Text>}
              <View style={[detailStyles.separator, { backgroundColor: c.border }]} />
              <DetailLine locale={locale} title={d.t('المجموع الفرعي', 'Subtotal')} value={formatSyp(order.subtotalSyp, locale)} />
              <DetailLine locale={locale} title={d.t('رسوم التوصيل', 'Delivery fee')} value={Number(order.deliveryFeeSyp) === 0 ? d.t('مجاني', 'Free') : formatSyp(order.deliveryFeeSyp, locale)} />
              {Number(order.discountSyp) > 0 ? <DetailLine locale={locale} title={d.t('الخصم', 'Discount')} value={`−${formatSyp(order.discountSyp, locale)}`} /> : null}
              <View style={[detailStyles.totalRow, { borderTopColor: c.border, flexDirection: d.row }]}>
                <Text style={[detailStyles.totalLabel, { color: c.foreground, textAlign: d.textAlign }]}>{d.t('الإجمالي المحفوظ', 'Recorded total')}</Text>
                <Text style={[detailStyles.totalValue, { color: c.foreground }]}>{formatSyp(order.totalSyp, locale)}</Text>
              </View>
            </Card>

            <Card style={detailStyles.sectionCard}>
              <Text style={[s.sectionTitle, { color: c.foreground, textAlign: d.textAlign }]}>{d.t('معلومات التوصيل', 'Delivery information')}</Text>
              <DetailLine locale={locale} title={d.t('طريقة التوصيل', 'Delivery method')} value={d.isArabic ? order.deliveryMethodNameAr : order.deliveryMethodNameEn} />
              {order.deliveryDistanceKm !== null ? <DetailLine locale={locale} title={order.deliveryPricingMode === 'zones' ? d.t('المسافة من مركز المنطقة', 'Distance from zone center') : d.t('المسافة المباشرة (خط مستقيم)', 'Direct-line distance')} value={`${order.deliveryDistanceKm.toFixed(3)} km · ${d.t('ليست مسافة الطريق', 'not driving distance')}`} /> : null}
              {typeof order.deliveryEstimatedMinDays === 'number' && typeof order.deliveryEstimatedMaxDays === 'number' ? <DetailLine locale={locale} title={d.t('التقدير المسجل', 'Recorded estimate')} value={order.deliveryEstimatedMinDays === order.deliveryEstimatedMaxDays ? d.t(`${order.deliveryEstimatedMinDays} يوم`, `${order.deliveryEstimatedMinDays} day${order.deliveryEstimatedMinDays === 1 ? '' : 's'}`) : d.t(`${order.deliveryEstimatedMinDays}–${order.deliveryEstimatedMaxDays} أيام`, `${order.deliveryEstimatedMinDays}–${order.deliveryEstimatedMaxDays} days`)} /> : null}
              {order.pickupLocation ? (
                <>
                  <DetailLine locale={locale} title={d.t('موقع الاستلام', 'Pickup location')} value={`${d.isArabic ? order.pickupLocation.nameAr : order.pickupLocation.nameEn} · ${d.isArabic ? order.pickupLocation.addressAr : order.pickupLocation.addressEn}`} />
                </>
              ) : null}
              {order.address ? (
                <>
                  <DetailLine locale={locale} title={d.t('المستلم', 'Recipient')} value={order.address.recipientName} />
                  <DetailLine locale={locale} title={d.t('رقم الهاتف', 'Phone')} value={order.address.phone} />
                  <DetailLine locale={locale} title={d.t('العنوان المحفوظ', 'Saved address')} value={[d.isArabic ? order.address.cityAr : order.address.cityEn, order.address.area, order.address.street, order.address.buildingApartment].filter(Boolean).join(d.isArabic ? '، ' : ', ')} />
                </>
              ) : <Notice locale={locale} text={d.t('لا يتوفر عنوان توصيل محفوظ لهذا الطلب.', 'No saved delivery address is available for this order.')} />}
              {order.address?.details ? <DetailLine locale={locale} title={d.t('تفاصيل إضافية', 'Additional details')} value={order.address.details} /> : null}
              {order.address?.instructions ? <DetailLine locale={locale} title={d.t('تعليمات التوصيل', 'Delivery instructions')} value={order.address.instructions} /> : null}
            </Card>

            <Card style={detailStyles.sectionCard}>
              <Text style={[s.sectionTitle, { color: c.foreground, textAlign: d.textAlign }]}>{d.t('معلومات الدفع', 'Payment information')}</Text>
              <DetailLine locale={locale} title={d.t('وسيلة الدفع', 'Payment method')} value={d.isArabic ? order.paymentMethodNameAr : order.paymentMethodNameEn} />
              <DetailLine locale={locale} title={d.t('حالة الدفع', 'Payment status')} value={paymentStatusCopy(order.paymentStatus, locale)} />
              {order.paymentConfirmedAt ? <DetailLine locale={locale} title={d.t('وقت تأكيد استلام المبلغ', 'Payment receipt confirmed')} value={formatOrderDateTime(order.paymentConfirmedAt, locale)} /> : null}
              {order.paymentStatus === 'unpaid' && order.paymentMethodCode === 'cash_on_delivery' ? <Notice locale={locale} text={d.t('يبقى الطلب غير مدفوع حتى يؤكد مسؤول مخوّل استلام المبلغ عند التسليم.', 'The order remains unpaid until an authorized administrator confirms the cash was collected.')} /> : null}
              {order.paymentStatus === 'unpaid' && order.paymentMethodCode === 'sham_cash' ? <Notice locale={locale} text={d.t('يبقى الطلب غير مدفوع حتى يؤكد مسؤول مخوّل استلام المبلغ عبر شام كاش.', 'The order remains unpaid until an authorized administrator confirms the Sham Cash payment was received.')} /> : null}
            </Card>

            <View style={[detailStyles.actions, { flexDirection: d.row }]}>
              <View style={{ flex: 1 }}><Button label={d.t('إعادة الطلب', 'Reorder')} onPress={() => void reorder()} loading={busy} disabled={order.items.length === 0} icon="cart-plus" testID="order-detail-reorder" /></View>
              <View style={{ flex: 1 }}><Button label={d.t('تواصل مع الدعم', 'Contact support')} onPress={() => onHelp(order.reference)} variant="outline" icon="help-circle-outline" testID="order-detail-support" /></View>
            </View>
            {outcomes ? (
              <View testID="order-detail-reorder-results">
              <Card style={detailStyles.outcomeCard}>
                <Text style={[s.sectionTitle, { color: c.foreground, textAlign: d.textAlign }]}>{d.t(`نتيجة الإضافة · ${addedCount} من ${order.items.length}`, `Reorder results · ${addedCount} of ${order.items.length} added`)}</Text>
                {outcomes.map((item, index) => (
                  <View key={`${item.name}-${index}`} style={[detailStyles.outcomeRow, { flexDirection: d.row }]}>
                    <MaterialCommunityIcons name={item.added ? 'check-circle-outline' : 'alert-circle-outline'} size={18} color={item.added ? c.successForeground : c.destructive} />
                    <View style={{ flex: 1 }}>
                      <Text style={[detailStyles.outcomeName, { color: c.foreground, textAlign: d.textAlign }]}>{item.name}</Text>
                      <Text style={[s.body, { color: c.mutedForeground, fontSize: 11, textAlign: d.textAlign }]}>{item.message}</Text>
                    </View>
                  </View>
                ))}
                {addedCount > 0 || needsPriceReview ? <Button label={d.t('عرض السلة', 'View cart')} onPress={onCart} icon="cart-outline" testID="order-detail-view-cart" /> : null}
              </Card>
              </View>
            ) : null}
            {order.status === 'cancelled' ? <Notice locale={locale} tone="error" text={d.t('تم إلغاء هذا الطلب؛ التتبع غير متاح.', 'This order was cancelled; tracking is unavailable.')} /> : null}
          </View>
        )}
      </ScrollView>
      {footer}
    </View>
  );
}

const detailStyles = StyleSheet.create({
  content: { flexGrow: 1, width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 18, paddingBottom: 18, gap: 12 },
  refresh: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  summaryCard: { padding: 16, gap: 13, borderRadius: 20 },
  summaryHead: { alignItems: 'flex-start', gap: 10 },
  eyebrow: { fontFamily: 'Cairo_600SemiBold', fontSize: 9, letterSpacing: 0.8 },
  reference: { fontFamily: 'Cairo_700Bold', fontSize: 16, writingDirection: 'ltr' },
  statusPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, maxWidth: '46%' },
  statusText: { fontFamily: 'Cairo_600SemiBold', fontSize: 10, textAlign: 'center' },
  separator: { height: StyleSheet.hairlineWidth, width: '100%' },
  progressBars: { gap: 7 },
  progressBar: { height: 4, borderRadius: 4, flex: 1 },
  progressLabels: { justifyContent: 'space-between' },
  progressLabel: { fontFamily: 'Cairo_500Medium', fontSize: 10 },
  sectionCard: { padding: 15, gap: 9, borderRadius: 20 },
  line: { minHeight: 26, justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  productRow: { alignItems: 'center', gap: 10, paddingVertical: 6 },
  productImage: { width: 58, height: 58, borderWidth: StyleSheet.hairlineWidth, borderRadius: 15, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  productImageFill: { width: '100%', height: '100%' },
  productTitle: { fontFamily: 'Cairo_600SemiBold', fontSize: 12, lineHeight: 18 },
  productTotal: { fontFamily: 'Cairo_700Bold', fontSize: 11, textAlign: 'right', flexShrink: 0 },
  totalRow: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10, marginTop: 2, justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  totalLabel: { fontFamily: 'Cairo_700Bold', fontSize: 13 },
  totalValue: { fontFamily: 'Cairo_700Bold', fontSize: 15, writingDirection: 'ltr' },
  actions: { gap: 9, alignItems: 'stretch' },
  outcomeCard: { padding: 14, gap: 10, borderRadius: 18 },
  outcomeRow: { gap: 9, alignItems: 'flex-start' },
  outcomeName: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10, paddingHorizontal: 18, paddingBottom: 10, width: '100%', maxWidth: 560, alignSelf: 'center' },
});
