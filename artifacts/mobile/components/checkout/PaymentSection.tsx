import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { PaymentMethod } from '@workspace/api-client-react';
import { StyleSheet, Text, View } from 'react-native';
import { CheckoutSection, type IconName } from '@/components/checkout/CheckoutKit';
import { PressableScale } from '@/components/motion/PressableScale';
import { usePerkText } from '@/components/PerkScreen';
import { useColors } from '@/hooks/useColors';

/** Both ways to pay are on the page; one tap chooses. */
export function PaymentSection({
  methods,
  selectedCode,
  onSelect,
}: {
  methods: PaymentMethod[];
  selectedCode: string | null;
  onSelect: (code: string) => void;
}) {
  const colors = useColors();
  const { t, row, align, writing, isArabic } = usePerkText();
  const line = { textAlign: align, writingDirection: writing } as const;
  const hint = (method: PaymentMethod) =>
    (isArabic ? method.descriptionAr : method.descriptionEn) ??
    (method.code === 'cash_on_delivery'
      ? t('بتدفع للمندوب وقت تستلم', 'Pay the courier when it arrives')
      : t('بتدفع من محفظتك، والمتجر بيأكّد معك', 'Pay from your wallet; the store confirms with you'));
  const icon = (code: string): IconName => (code === 'cash_on_delivery' ? 'hand-coin-outline' : 'cellphone-check');

  return (
    <CheckoutSection icon="wallet" testID="checkout-payment" title={t('كيف بدك تدفع؟', 'How would you like to pay?')}>
      <View accessibilityRole="radiogroup" style={[styles.cards, { flexDirection: row }]}>
        {methods.map((method) => {
          const active = method.code === selectedCode;
          return (
            <PressableScale
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              key={method.code}
              onPress={() => onSelect(method.code)}
              style={[styles.card, { borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.secondary : colors.card }]}
              testID={`checkout-pay-${method.code}`}
            >
              <View style={[styles.head, { flexDirection: row }]}>
                <View style={[styles.icon, { backgroundColor: active ? colors.primary : colors.muted }]}>
                  <MaterialCommunityIcons color={active ? colors.primaryForeground : colors.mutedForeground} name={icon(method.code)} size={21} />
                </View>
                <MaterialCommunityIcons color={active ? colors.primary : colors.border} name={active ? 'check-circle' : 'circle-outline'} size={23} />
              </View>
              <Text style={[styles.name, line, { color: colors.foreground }]}>{isArabic ? method.nameAr : method.nameEn}</Text>
              <Text style={[styles.hint, line, { color: colors.mutedForeground }]}>{hint(method)}</Text>
            </PressableScale>
          );
        })}
      </View>
    </CheckoutSection>
  );
}

const styles = StyleSheet.create({
  cards: { flexWrap: 'wrap', gap: 10 },
  card: { flexGrow: 1, flexBasis: '45%', minHeight: 122, borderRadius: 18, borderWidth: 1.5, padding: 12, gap: 2 },
  head: { alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  icon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: 'Cairo_700Bold', fontSize: 14, lineHeight: 23 },
  hint: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 19 },
});
