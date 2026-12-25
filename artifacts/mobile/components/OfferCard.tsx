import { MaterialCommunityIcons } from '@expo/vector-icons';
import { formatSypAmount, type CatalogProduct } from '@workspace/api-client-react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTimeLeft } from '@/components/Countdown';
import { PressableScale } from '@/components/motion/PressableScale';
import { usePerkText } from '@/components/PerkScreen';
import { useColors } from '@/hooks/useColors';
import { daysText } from '@/lib/days';

function EndsIn({ endsAt }: { endsAt: string }) {
  const { t, locale, row } = usePerkText();
  const colors = useColors();
  const left = useTimeLeft(endsAt);
  if (!left) return null;
  const clock = [left.hours, left.minutes, left.seconds].map((part) => String(part).padStart(2, '0')).join(':');
  return (
    <View style={[styles.ends, { flexDirection: row }]}>
      <MaterialCommunityIcons color={colors.destructive} name="timer-sand" size={13} />
      <Text style={[styles.endsText, { color: colors.destructive }]}>
        {left.days > 0 ? t(`باقي ${daysText(left.days, locale)}`, `${daysText(left.days, locale)} left`) : t(`باقي ${clock}`, `${clock} left`)}
      </Text>
    </View>
  );
}

/** One offer on the offers page: picture, discount, both prices, and straight to the cart. */
export function OfferCard({
  product,
  pending,
  showEnd = false,
  onOpen,
  onAdd,
}: {
  product: CatalogProduct;
  pending: boolean;
  showEnd?: boolean;
  onOpen: () => void;
  onAdd: () => void;
}) {
  const colors = useColors();
  const { t, locale, row, edge, align, writing } = usePerkText();
  const { offer } = product;
  if (!offer) return null;
  const price = product.retailPrice ?? 0;
  const name = t(product.nameAr, product.nameEn);
  const size = t(product.sizeLabelAr ?? '', product.sizeLabelEn ?? '');
  const text = { textAlign: align, writingDirection: writing };

  return (
    <PressableScale
      accessibilityLabel={`${name}، ${offer.percent}%`}
      accessibilityRole="button"
      onPress={onOpen}
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, flexDirection: row }]}
      testID={`offer-${product.slug}`}
    >
      <View>
        {product.images[0] ? <Image resizeMode="cover" source={{ uri: product.images[0].imageRef }} style={styles.image} /> : <View style={[styles.image, { backgroundColor: colors.secondary }]} />}
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{`-${offer.percent}%`}</Text>
        </View>
      </View>
      <View style={[styles.body, { alignItems: edge }]}>
        <Text numberOfLines={1} style={[styles.name, text, { color: colors.foreground }]}>{name}</Text>
        {size ? <Text numberOfLines={1} style={[styles.size, text, { color: colors.mutedForeground }]}>{size}</Text> : null}
        <Text style={[styles.old, { color: colors.mutedForeground }]}>{offer.originalPrice.toLocaleString('en-US')}</Text>
        <Text numberOfLines={1} style={[styles.price, { color: colors.link }]}>{formatSypAmount(price, locale)}</Text>
        <Text style={[styles.save, text, { color: colors.foreground, backgroundColor: colors.secondary }]}>
          {t(`بتوفّر ${(offer.originalPrice - price).toLocaleString('en-US')}`, `You save ${(offer.originalPrice - price).toLocaleString('en-US')}`)}
        </Text>
        {showEnd && offer.endsAt ? <EndsIn endsAt={offer.endsAt} /> : null}
      </View>
      <Pressable
        accessibilityLabel={t(`أضف ${product.nameAr} للسلة`, `Add ${product.nameEn} to the cart`)}
        accessibilityRole="button"
        disabled={pending || !product.canPurchase}
        hitSlop={6}
        onPress={(event) => {
          event.stopPropagation();
          onAdd();
        }}
        style={({ pressed }) => [styles.add, { backgroundColor: colors.primary, opacity: pressed || !product.canPurchase ? 0.6 : 1 }]}
        testID={`offer-add-${product.slug}`}
      >
        {pending ? <ActivityIndicator color={colors.primaryForeground} size="small" /> : <MaterialCommunityIcons color={colors.primaryForeground} name="cart-plus" size={21} />}
      </Pressable>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', gap: 12, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, padding: 10 },
  image: { width: 104, height: 128, borderRadius: 16 },
  badge: { position: 'absolute', top: 7, left: 7, backgroundColor: '#b91c1c', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 1 },
  badgeText: { fontFamily: 'Cairo_700Bold', fontSize: 12, lineHeight: 19, color: '#ffffff' },
  body: { flex: 1, minWidth: 0 },
  name: { fontFamily: 'ElMessiri_700Bold', fontSize: 16, lineHeight: 26 },
  size: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 18 },
  old: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 18, textDecorationLine: 'line-through', marginTop: 2 },
  price: { fontFamily: 'Cairo_700Bold', fontSize: 16, lineHeight: 25 },
  save: { fontFamily: 'Cairo_600SemiBold', fontSize: 11, lineHeight: 19, borderRadius: 999, overflow: 'hidden', paddingHorizontal: 9, marginTop: 3 },
  ends: { alignItems: 'center', gap: 4, marginTop: 4 },
  endsText: { fontFamily: 'Cairo_600SemiBold', fontSize: 11, lineHeight: 18, fontVariant: ['tabular-nums'] },
  add: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
