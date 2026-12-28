import { MaterialCommunityIcons } from '@expo/vector-icons';
import { formatSypAmount } from '@workspace/api-client-react';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { usePerkText } from '@/components/PerkScreen';
import { useColors } from '@/hooks/useColors';
import type { CheckoutTotals } from '@/lib/checkout-totals';

const TOOTH = 12;

/** The bill, drawn like a paper receipt torn off at the bottom. */
export function Receipt({
  totals,
  total,
  rewardPercent,
  deliveryFee,
}: {
  totals: CheckoutTotals;
  /** With the delivery fee once it is known. */
  total: string;
  /** Set when the discount is the honeycomb reward. */
  rewardPercent: number | null;
  /** Null when the store sets the fee later. */
  deliveryFee: string | null;
}) {
  const colors = useColors();
  const { t, row, locale, writing } = usePerkText();
  const [width, setWidth] = useState(0);
  const money = (value: string) => formatSypAmount(value, locale);
  // The minus belongs to the number, so both stay left-to-right inside the Arabic text.
  const minus = (value: string) => money(value).replace(/[\d.,]*\d/, (digits) => `\u2066−${digits}\u2069`);
  const teeth = Math.max(1, Math.round(width / (TOOTH * 2)));
  const step = width / teeth;
  const edge = `M0 0H${width}V2${Array.from({ length: teeth }, (_, i) => {
    const right = width - step * i;
    return `L${(right - step / 2).toFixed(2)} ${TOOTH}L${(right - step).toFixed(2)} 2`;
  }).join('')}Z`;

  const rows = [
    { key: 'products', label: t('قيمة المنتجات', 'Products'), value: money(totals.before) },
    ...(totals.offers ? [{ key: 'offers', label: t('خصم العروض', 'Offers'), value: minus(totals.offers), good: true }] : []),
    ...(totals.discount
      ? [{
          key: 'discount',
          label: rewardPercent ? t(`مكافأة خليتي ${rewardPercent}%`, `My hive reward ${rewardPercent}%`) : t('خصم', 'Discount'),
          value: minus(totals.discount),
          good: true,
        }]
      : []),
    { key: 'delivery', label: t('التوصيل', 'Delivery'), value: deliveryFee === null ? t('بيحدده المتجر', 'Set by the store') : Number(deliveryFee) === 0 ? t('مجاني', 'Free') : money(deliveryFee) },
  ];

  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={styles.wrap} testID="checkout-receipt">
      <View style={[styles.paper, { backgroundColor: colors.card }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.foreground }]}>{t('الفاتورة', 'Your bill')}</Text>
        {rows.map((item) => (
          <View key={item.key} style={[styles.row, { flexDirection: row }]} testID={`checkout-bill-${item.key}`}>
            <Text style={[styles.label, { color: 'good' in item ? colors.link : colors.mutedForeground, writingDirection: writing }]}>{item.label}</Text>
            <Text style={[styles.value, { color: 'good' in item ? colors.link : colors.foreground, writingDirection: writing }]}>{item.value}</Text>
          </View>
        ))}
        <View style={[styles.dashes, { borderColor: colors.border }]} />
        <View style={[styles.row, { flexDirection: row }]}>
          <Text style={[styles.totalLabel, { color: colors.foreground, writingDirection: writing }]}>{t('الإجمالي', 'Total')}</Text>
          <Text style={[styles.totalValue, { color: colors.foreground, writingDirection: writing }]} testID="checkout-bill-total">{money(total)}</Text>
        </View>
        {totals.saved ? (
          <View style={[styles.saved, { flexDirection: row }]} testID="checkout-saved">
            <MaterialCommunityIcons color="#3a1a06" name="crown" size={18} />
            <Text style={[styles.savedText, { writingDirection: writing }]}>{t(`وفّرت ${money(totals.saved)} بهالطلب`, `You saved ${money(totals.saved)} on this order`)}</Text>
          </View>
        ) : null}
      </View>
      <Svg height={TOOTH} style={styles.edge} width={width}>
        <Path d={edge} fill={colors.card} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { shadowColor: '#b06a08', shadowOpacity: 0.12, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } },
  paper: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 14, gap: 8 },
  edge: { marginTop: -1 },
  title: { fontFamily: 'ElMessiri_700Bold', fontSize: 18, lineHeight: 28, textAlign: 'center', marginBottom: 2 },
  row: { alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  label: { flexShrink: 1, fontFamily: 'Cairo_400Regular', fontSize: 13.5, lineHeight: 23 },
  value: { fontFamily: 'Cairo_600SemiBold', fontSize: 13.5, lineHeight: 23 },
  dashes: { borderTopWidth: 1.5, borderStyle: 'dashed', marginVertical: 4 },
  totalLabel: { fontFamily: 'Cairo_700Bold', fontSize: 16, lineHeight: 27 },
  totalValue: { fontFamily: 'Cairo_700Bold', fontSize: 19, lineHeight: 30 },
  saved: { alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 14, backgroundColor: '#ffd361', paddingVertical: 8, paddingHorizontal: 12, marginTop: 4 },
  savedText: { flexShrink: 1, color: '#3a1a06', fontFamily: 'Cairo_700Bold', fontSize: 13.5, lineHeight: 22 },
});
