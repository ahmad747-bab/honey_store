import { MaterialCommunityIcons } from '@expo/vector-icons';
import { formatSypAmount, type CartEntry } from '@workspace/api-client-react';
import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { CheckoutSection } from '@/components/checkout/CheckoutKit';
import { usePerkText } from '@/components/PerkScreen';
import { useColors } from '@/hooks/useColors';
import { resolveCatalogImage } from '@/lib/guestHomeCatalog';

/** The ordered products; quantities change right here, without going back to the cart. */
export function ItemsSection({
  items,
  itemCount,
  pendingIds,
  locked,
  onQuantity,
  onRemove,
}: {
  items: CartEntry[];
  itemCount: number;
  pendingIds: string[];
  /** While the order is being sent nothing may change. */
  locked: boolean;
  onQuantity: (productId: string, quantity: number) => void;
  onRemove: (productId: string) => void;
}) {
  const { t, isArabic } = usePerkText();
  const colors = useColors();
  const count = isArabic
    ? itemCount === 1 ? 'قطعة وحدة' : itemCount === 2 ? 'قطعتين' : `${itemCount} ${itemCount <= 10 ? 'قطع' : 'قطعة'}`
    : `${itemCount} ${itemCount === 1 ? 'item' : 'items'}`;
  return (
    <CheckoutSection icon="basket" note={count} testID="checkout-items" title={t('طلبك', 'Your order')}>
      {items.map((item, index) => (
        <View key={item.productId} style={index > 0 && [styles.divider, { borderTopColor: colors.border }]}>
          <Item item={item} locked={locked} onQuantity={onQuantity} onRemove={onRemove} pending={pendingIds.includes(item.productId)} />
        </View>
      ))}
    </CheckoutSection>
  );
}

function Item({
  item,
  pending,
  locked,
  onQuantity,
  onRemove,
}: {
  item: CartEntry;
  pending: boolean;
  locked: boolean;
  onQuantity: (productId: string, quantity: number) => void;
  onRemove: (productId: string) => void;
}) {
  const colors = useColors();
  const { t, row, align, writing, locale, isArabic } = usePerkText();
  const [imageFailed, setImageFailed] = useState(false);
  const line = { textAlign: align, writingDirection: writing } as const;
  const name = isArabic ? item.nameAr : item.nameEn;
  const image = resolveCatalogImage(item.imageRef);
  const unit = isArabic ? (item.weightUnit === 'kg' ? 'كجم' : 'جم') : item.weightUnit;
  const hasOffer = Boolean(item.originalPriceSyp && item.unitPriceSyp && Number(item.originalPriceSyp) > Number(item.unitPriceSyp));
  const problem = item.issueCodes.includes('OUT_OF_STOCK') || item.issueCodes.includes('PRODUCT_UNAVAILABLE')
    ? t('خلص من المتجر. احذفه لتكمّل طلبك.', 'Sold out. Remove it to continue.')
    : item.issueCodes.includes('INSUFFICIENT_STOCK')
      ? t('الكمية أكتر من الموجود. نقّصها شوي.', 'More than we have in stock. Lower the quantity.')
      : item.issueCodes.includes('PRICE_CHANGED')
        ? t('تغيّر سعره من وقت ضفته للسلة.', 'Its price changed since you added it.')
        : item.issueCodes.length > 0
          ? t('ما قدرنا نتأكد من سعره أو توفّره.', 'We could not confirm its price or stock.')
          : null;
  const last = item.quantity <= 1;
  const blocked = pending || locked;

  return (
    <View style={[styles.item, { flexDirection: row }]} testID={`checkout-item-${item.productId}`}>
      <View style={[styles.imageFrame, { backgroundColor: colors.secondary }]}>
        {image && !imageFailed ? (
          <Image accessibilityLabel={name} onError={() => setImageFailed(true)} resizeMode="cover" source={image} style={styles.image} />
        ) : (
          <MaterialCommunityIcons color={colors.primary} name="hexagon-multiple" size={28} />
        )}
      </View>
      <View style={styles.flex}>
        <Text numberOfLines={2} style={[styles.name, line, { color: colors.foreground }]}>{name}</Text>
        <View style={[styles.meta, { flexDirection: row }]}>
          {item.weight !== null && item.weight > 0 ? (
            <Text style={[styles.weight, { color: colors.mutedForeground, writingDirection: writing }]}>{`${item.weight} ${unit}`}</Text>
          ) : null}
          {hasOffer ? (
            <View style={[styles.offer, { backgroundColor: colors.secondary }]}>
              <Text style={[styles.offerText, { color: colors.link }]}>{t('عليه عرض', 'On offer')}</Text>
            </View>
          ) : null}
        </View>
        <View style={[styles.bottom, { flexDirection: row }]}>
          <View style={[styles.stepper, { borderColor: colors.border, backgroundColor: colors.background }]}>
            <StepButton
              disabled={blocked}
              icon={last ? 'trash-can-outline' : 'minus'}
              label={last ? t(`حذف ${name}`, `Remove ${name}`) : t(`إنقاص ${name}`, `One less ${name}`)}
              onPress={() => (last ? onRemove(item.productId) : onQuantity(item.productId, item.quantity - 1))}
              testID={`checkout-minus-${item.productId}`}
            />
            {pending ? (
              <ActivityIndicator color={colors.primary} size="small" style={styles.quantity} />
            ) : (
              <Text style={[styles.quantity, { color: colors.foreground }]}>{item.quantity}</Text>
            )}
            <StepButton
              disabled={blocked || !item.canIncrease}
              icon="plus"
              label={t(`زيادة ${name}`, `One more ${name}`)}
              onPress={() => onQuantity(item.productId, item.quantity + 1)}
              testID={`checkout-plus-${item.productId}`}
            />
          </View>
          <View style={{ alignItems: isArabic ? 'flex-start' : 'flex-end' }}>
            {hasOffer ? (
              <Text style={[styles.oldPrice, { color: colors.mutedForeground, writingDirection: writing }]}>
                {formatSypAmount((Number(item.originalPriceSyp) * item.quantity).toFixed(2), locale)}
              </Text>
            ) : null}
            <Text style={[styles.price, { color: colors.foreground, writingDirection: writing }]}>
              {item.lineTotalSyp === null ? t('السعر غير متاح', 'Price unavailable') : formatSypAmount(item.lineTotalSyp, locale)}
            </Text>
          </View>
        </View>
        {problem ? (
          <Text style={[styles.problem, line, { color: colors.destructive }]} testID={`checkout-problem-${item.productId}`}>{problem}</Text>
        ) : null}
      </View>
    </View>
  );
}

function StepButton({ icon, label, disabled, onPress, testID }: { icon: 'plus' | 'minus' | 'trash-can-outline'; label: string; disabled: boolean; onPress: () => void; testID: string }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={{ top: 6, bottom: 6 }}
      onPress={onPress}
      style={({ pressed }) => [styles.stepButton, pressed && { backgroundColor: colors.secondary }, disabled && styles.faded]}
      testID={testID}
    >
      <MaterialCommunityIcons color={icon === 'trash-can-outline' ? colors.destructive : colors.foreground} name={icon} size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 14 },
  item: { alignItems: 'flex-start', gap: 12 },
  imageFrame: { width: 84, height: 84, borderRadius: 18, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  name: { fontFamily: 'Cairo_700Bold', fontSize: 15, lineHeight: 25 },
  meta: { alignItems: 'center', gap: 8, minHeight: 22 },
  weight: { fontFamily: 'Cairo_400Regular', fontSize: 12.5, lineHeight: 20 },
  offer: { borderRadius: 9, paddingHorizontal: 8 },
  offerText: { fontFamily: 'Cairo_600SemiBold', fontSize: 11.5, lineHeight: 20 },
  bottom: { alignItems: 'flex-end', justifyContent: 'space-between', gap: 8, marginTop: 6 },
  // Minus on the left and plus on the right in both languages, like the cart page.
  stepper: { height: 38, flexDirection: 'row', alignItems: 'center', borderRadius: 19, borderWidth: 1, overflow: 'hidden' },
  stepButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  faded: { opacity: 0.35 },
  quantity: { minWidth: 24, textAlign: 'center', fontFamily: 'Cairo_700Bold', fontSize: 15, lineHeight: 24 },
  oldPrice: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 17, textDecorationLine: 'line-through' },
  price: { fontFamily: 'Cairo_700Bold', fontSize: 15, lineHeight: 23 },
  problem: { fontFamily: 'Cairo_600SemiBold', fontSize: 12, lineHeight: 20, marginTop: 5 },
});
