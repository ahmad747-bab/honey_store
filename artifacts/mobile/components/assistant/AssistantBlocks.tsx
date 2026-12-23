import { MaterialCommunityIcons } from '@expo/vector-icons';
import { formatSypAmount } from '@workspace/api-client-react';
import { useEffect, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { useColors } from '@/hooks/useColors';
import type {
  AssistantAction,
  AssistantBlock,
  AssistantProduct,
  AssistantSize,
} from '@/lib/assistant';

type Locale = 'ar' | 'en';
type Of<T extends AssistantBlock['type']> = Extract<AssistantBlock, { type: T }>;

function useSide(locale: Locale) {
  const isArabic = locale === 'ar';
  return {
    isArabic,
    row: (isArabic ? 'row-reverse' : 'row') as 'row-reverse' | 'row',
    align: (isArabic ? 'right' : 'left') as 'right' | 'left',
    writing: (isArabic ? 'rtl' : 'ltr') as 'rtl' | 'ltr',
    t: (ar: string, en: string) => (isArabic ? ar : en),
  };
}

/** A product the assistant suggests: pick the size, add it, or open its page. */
export function ProductBlockCard({
  item,
  locale,
  onAdd,
  onOpen,
}: {
  item: AssistantProduct;
  locale: Locale;
  onAdd: (productId: string, quantity: number) => Promise<boolean>;
  onOpen: (size: AssistantSize) => void;
}) {
  const colors = useColors();
  const side = useSide(locale);
  const [productId, setProductId] = useState(item.productId);
  const [state, setState] = useState<'idle' | 'busy' | 'added'>('idle');
  const size = item.sizes.find((entry) => entry.productId === productId) ?? item.sizes[0];

  useEffect(() => {
    if (state !== 'added') return;
    const timer = setTimeout(() => setState('idle'), 2500);
    return () => clearTimeout(timer);
  }, [state]);

  if (!size) return null;
  const add = async () => {
    setState('busy');
    setState((await onAdd(size.productId, item.quantity)) ? 'added' : 'idle');
  };

  return (
    <View
      style={[styles.product, { backgroundColor: colors.card, borderColor: colors.border }]}
      testID={`assistant-product-${item.slug}`}
    >
      <Pressable accessibilityRole="button" onPress={() => onOpen(size)}>
        {item.image ? (
          <Image resizeMode="cover" source={{ uri: item.image }} style={styles.productImage} />
        ) : (
          <View style={[styles.productImage, { backgroundColor: colors.secondary }]} />
        )}
        {size.offerPercent ? (
          <View style={[styles.offerBadge, { backgroundColor: '#b91c1c' }]}>
            <Text style={styles.offerBadgeText}>{`-${size.offerPercent}%`}</Text>
          </View>
        ) : null}
        <Text numberOfLines={1} style={[styles.productName, { color: colors.foreground }]}>
          {side.t(item.nameAr, item.nameEn)}
        </Text>
      </Pressable>
      <View style={styles.sizes}>
        {item.sizes.map((entry) => {
          const selected = entry.productId === size.productId;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected }}
              key={entry.productId}
              onPress={() => setProductId(entry.productId)}
              style={[
                styles.size,
                {
                  backgroundColor: selected ? colors.primary : colors.background,
                  borderColor: selected ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.sizeText,
                  { color: selected ? colors.primaryForeground : colors.foreground },
                ]}
              >
                {side.t(entry.labelAr, entry.labelEn)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {size.offerPercent ? (
        <Text style={[styles.oldPrice, { color: colors.mutedForeground }]}>
          {Number(size.basePriceSyp).toLocaleString('en-US')}
        </Text>
      ) : null}
      <Text style={[styles.productPrice, { color: colors.link }]}>
        {formatSypAmount(size.priceSyp, locale)}
      </Text>
      <Pressable
        accessibilityRole="button"
        disabled={state === 'busy'}
        onPress={() => void add()}
        style={[
          styles.addButton,
          {
            backgroundColor: state === 'added' ? colors.success : colors.foreground,
            flexDirection: side.row,
            opacity: state === 'busy' ? 0.6 : 1,
          },
        ]}
        testID={`assistant-add-${item.slug}`}
      >
        <MaterialCommunityIcons
          name={state === 'added' ? 'check' : 'cart-plus'}
          size={15}
          color={state === 'added' ? colors.successForeground : colors.card}
        />
        <Text
          style={[
            styles.addLabel,
            { color: state === 'added' ? colors.successForeground : colors.card },
          ]}
        >
          {state === 'added'
            ? side.t('صار بالسلة', 'Added')
            : item.quantity > 1
              ? side.t(`أضف ${item.quantity} للسلة`, `Add ${item.quantity}`)
              : side.t('أضف للسلة', 'Add to cart')}
        </Text>
      </Pressable>
    </View>
  );
}

export function ProductsBlock({
  block,
  locale,
  onAdd,
  onOpen,
}: {
  block: Of<'products'>;
  locale: Locale;
  onAdd: (productId: string, quantity: number) => Promise<boolean>;
  onOpen: (item: AssistantProduct, size: AssistantSize) => void;
}) {
  const items = locale === 'ar' ? [...block.items].reverse() : block.items;
  const [scroller, setScroller] = useState<ScrollViewInstance | null>(null);
  return (
    <ScrollView
      contentContainerStyle={[styles.products, locale === 'ar' && styles.productsArabic]}
      horizontal
      // Arabic starts from the right edge.
      onContentSizeChange={() => locale === 'ar' && scroller?.scrollToEnd({ animated: false })}
      ref={setScroller}
      showsHorizontalScrollIndicator={false}
    >
      {items.map((item) => (
        <ProductBlockCard
          item={item}
          key={item.slug}
          locale={locale}
          onAdd={onAdd}
          onOpen={(size) => onOpen(item, size)}
        />
      ))}
    </ScrollView>
  );
}

export function OrderBlock({
  block,
  locale,
  onTrack,
}: {
  block: Of<'order'>;
  locale: Locale;
  onTrack: (orderId: string) => void;
}) {
  const colors = useColors();
  const side = useSide(locale);
  return (
    <View style={[styles.panel, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={[styles.between, { flexDirection: side.row }]}>
        <Text style={[styles.panelTitle, { color: colors.foreground }]}>
          {side.t(`الطلب ${block.reference.replace('#', '')}`, `Order ${block.reference}`)}
        </Text>
        <View
          style={[
            styles.pill,
            { backgroundColor: block.cancelled ? colors.muted : colors.secondary },
          ]}
        >
          <Text style={[styles.pillText, { color: colors.secondaryForeground }]}>
            {side.t(block.statusAr, block.statusEn)}
          </Text>
        </View>
      </View>
      <Text
        numberOfLines={2}
        style={[
          styles.panelText,
          { color: colors.mutedForeground, textAlign: side.align, writingDirection: side.writing },
        ]}
      >
        {side.t(block.itemsAr, block.itemsEn)}
      </Text>
      {block.cancelled ? null : (
        <View style={[styles.steps, { flexDirection: side.row }]}>
          {block.steps.map((step) => {
            const on = step.done || step.current;
            return (
              <View key={step.labelEn} style={styles.step}>
                <View
                  style={[styles.stepBar, { backgroundColor: on ? colors.primary : colors.muted }]}
                />
                <Text
                  numberOfLines={2}
                  style={[
                    styles.stepLabel,
                    {
                      color: on ? colors.foreground : colors.mutedForeground,
                      fontFamily: step.current ? 'Cairo_700Bold' : 'Cairo_400Regular',
                    },
                  ]}
                >
                  {side.t(step.labelAr, step.labelEn)}
                </Text>
              </View>
            );
          })}
        </View>
      )}
      <View style={[styles.between, { flexDirection: side.row }]}>
        <Text style={[styles.total, { color: colors.link }]}>
          {formatSypAmount(block.totalSyp, locale)}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => onTrack(block.orderId)}
          style={[styles.track, { backgroundColor: colors.foreground, flexDirection: side.row }]}
          testID="assistant-track-order"
        >
          <MaterialCommunityIcons name="map-marker-path" size={15} color={colors.card} />
          <Text style={[styles.addLabel, { color: colors.card }]}>
            {side.t('تتبّع الطلب', 'Track order')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

export function CartBlock({ block, locale }: { block: Of<'cart'>; locale: Locale }) {
  const colors = useColors();
  const side = useSide(locale);
  return (
    <View style={[styles.panel, { backgroundColor: colors.card, borderColor: colors.border }]}>
      {block.lines.map((line) => (
        <View key={line.productId} style={[styles.between, { flexDirection: side.row }]}>
          <Text
            numberOfLines={1}
            style={[
              styles.panelText,
              { flex: 1, color: colors.foreground, textAlign: side.align, writingDirection: side.writing },
            ]}
          >
            {`${line.quantity} × ${side.t(line.nameAr, line.nameEn)} · ${side.t(line.sizeAr, line.sizeEn)}`}
          </Text>
          <Text style={[styles.panelText, { color: colors.mutedForeground }]}>
            {Number(line.lineTotalSyp).toLocaleString('en-US')}
          </Text>
        </View>
      ))}
      <View style={[styles.between, styles.totalRow, { flexDirection: side.row, borderTopColor: colors.border }]}>
        <Text style={[styles.panelTitle, { color: colors.foreground }]}>
          {side.t('المجموع', 'Total')}
        </Text>
        <Text style={[styles.total, { color: colors.link }]}>
          {formatSypAmount(block.totalSyp, locale)}
        </Text>
      </View>
    </View>
  );
}

export function CompareBlock({ block, locale }: { block: Of<'compare'>; locale: Locale }) {
  const colors = useColors();
  const side = useSide(locale);
  const rows = block.items[0]?.rows ?? [];
  return (
    <View style={[styles.panel, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={[styles.compareRow, { flexDirection: side.row }]}>
        {block.items.map((item) => (
          <Text key={item.slug} style={[styles.panelTitle, styles.compareCell, { color: colors.link }]}>
            {side.t(item.nameAr, item.nameEn)}
          </Text>
        ))}
      </View>
      {rows.map((row) => (
        <View key={row.key} style={[styles.compareGroup, { borderTopColor: colors.border }]}>
          <Text style={[styles.compareLabel, { color: colors.mutedForeground }]}>
            {side.t(row.labelAr, row.labelEn)}
          </Text>
          <View style={[styles.compareRow, { flexDirection: side.row }]}>
            {block.items.map((item) => {
              const value = item.rows.find((entry) => entry.key === row.key);
              return (
                <Text
                  key={item.slug}
                  style={[
                    styles.panelText,
                    styles.compareCell,
                    { color: colors.foreground, writingDirection: side.writing },
                  ]}
                >
                  {value ? side.t(value.valueAr, value.valueEn) : '—'}
                </Text>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

const risky = ['clear_cart', 'remove_from_cart', 'cancel_order'];

/** Reply buttons. The ones that delete something ask for a second tap. */
export function ActionsBlock({
  items,
  locale,
  disabled,
  onRun,
}: {
  items: AssistantAction[];
  locale: Locale;
  disabled: boolean;
  onRun: (action: AssistantAction) => Promise<boolean> | void;
}) {
  const colors = useColors();
  const side = useSide(locale);
  const [armed, setArmed] = useState<number | null>(null);
  const [done, setDone] = useState<number[]>([]);

  useEffect(() => {
    if (armed === null) return;
    const timer = setTimeout(() => setArmed(null), 4000);
    return () => clearTimeout(timer);
  }, [armed]);

  const press = async (action: AssistantAction, index: number) => {
    if (!risky.includes(action.type)) {
      void onRun(action);
      return;
    }
    if (armed !== index) {
      setArmed(index);
      return;
    }
    setArmed(null);
    if ((await onRun(action)) !== false) setDone((current) => [...current, index]);
  };

  return (
    <View style={[styles.actions, { flexDirection: side.row }]}>
      {items.map((action, index) => {
        const isRisky = risky.includes(action.type);
        const isMain = action.type === 'add_all' || (action.type === 'screen' && action.screen === 'checkout');
        const off = disabled || done.includes(index);
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: off }}
            disabled={off}
            key={`${action.type}-${index}`}
            onPress={() => void press(action, index)}
            style={({ pressed }) => [
              styles.action,
              {
                backgroundColor: isMain ? colors.primary : colors.card,
                borderColor: isRisky ? colors.destructive : colors.primary,
                opacity: off ? 0.5 : pressed ? 0.8 : 1,
              },
            ]}
            testID={`assistant-action-${action.type}`}
          >
            <Text
              style={[
                styles.actionText,
                {
                  color: isRisky
                    ? colors.destructive
                    : isMain
                      ? colors.primaryForeground
                      : colors.foreground,
                  writingDirection: side.writing,
                },
              ]}
            >
              {armed === index
                ? side.t('اضغط مرة ثانية للتأكيد', 'Tap again to confirm')
                : side.t(action.labelAr, action.labelEn)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  products: { gap: 10, paddingVertical: 2 },
  productsArabic: { flexGrow: 1, justifyContent: 'flex-end' },
  product: { width: 172, borderRadius: 20, borderWidth: 1, padding: 9 },
  productImage: { width: '100%', height: 112, borderRadius: 14 },
  offerBadge: { position: 'absolute', top: 6, left: 6, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 1 },
  offerBadgeText: { fontFamily: 'Cairo_700Bold', fontSize: 11, lineHeight: 17, color: '#ffffff' },
  productName: { fontFamily: 'Cairo_700Bold', fontSize: 13, lineHeight: 21, marginTop: 6, textAlign: 'center' },
  sizes: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 5, marginTop: 5 },
  size: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 2 },
  sizeText: { fontFamily: 'Cairo_500Medium', fontSize: 10, lineHeight: 16 },
  oldPrice: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 16, textAlign: 'center', textDecorationLine: 'line-through', marginTop: 4 },
  productPrice: { fontFamily: 'Cairo_700Bold', fontSize: 14, lineHeight: 23, textAlign: 'center' },
  addButton: { minHeight: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 6 },
  addLabel: { fontFamily: 'Cairo_600SemiBold', fontSize: 12, lineHeight: 19 },
  panel: { borderRadius: 20, borderWidth: 1, padding: 13, gap: 9 },
  panelTitle: { fontFamily: 'Cairo_700Bold', fontSize: 13, lineHeight: 21 },
  panelText: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 20 },
  between: { alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  totalRow: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  total: { fontFamily: 'Cairo_700Bold', fontSize: 14, lineHeight: 23 },
  pill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2 },
  pillText: { fontFamily: 'Cairo_600SemiBold', fontSize: 11, lineHeight: 18 },
  steps: { gap: 5 },
  step: { flex: 1, gap: 4 },
  stepBar: { height: 5, borderRadius: 3 },
  stepLabel: { fontSize: 9, lineHeight: 14, textAlign: 'center' },
  track: { borderRadius: 12, paddingHorizontal: 14, minHeight: 36, alignItems: 'center', gap: 6 },
  compareRow: { gap: 8 },
  compareCell: { flex: 1, textAlign: 'center' },
  compareGroup: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 7 },
  compareLabel: { fontFamily: 'Cairo_500Medium', fontSize: 10, lineHeight: 16, textAlign: 'center' },
  actions: { flexWrap: 'wrap', gap: 7 },
  action: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 13, paddingVertical: 6 },
  actionText: { fontFamily: 'Cairo_600SemiBold', fontSize: 12, lineHeight: 20 },
});
