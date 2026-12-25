import { MaterialCommunityIcons } from '@expo/vector-icons';
import { formatSypAmount, useGetSupportContactChannels, type OrderDetails } from '@workspace/api-client-react';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';

/** What to do after choosing Sham Cash: nothing moves until the store sees the money. */
export function ShamCashSteps({ order, locale }: { order: OrderDetails; locale: 'ar' | 'en' }) {
  const c = useOnboardingColors();
  const ar = locale === 'ar';
  const [failed, setFailed] = useState(false);
  const phone = useGetSupportContactChannels({ query: { retry: 1 } }).data?.channels.whatsapp?.contact?.replace(/\D/g, '') ?? '';
  if (order.paymentMethodCode !== 'sham_cash' || order.paymentStatus !== 'unpaid' || order.status !== 'pending_confirmation') return null;

  const amount = formatSypAmount(order.totalSyp, locale);
  const message = ar
    ? `مرحبا، بدي ادفع طلبي ${order.reference} شام كاش، المبلغ ${amount}.`
    : `Hello, I want to pay order ${order.reference} by Sham Cash. Amount: ${amount}.`;
  const text = { color: c.foreground, textAlign: ar ? 'right' : 'left', writingDirection: ar ? 'rtl' : 'ltr' } as const;
  return (
    <View style={[st.card, { backgroundColor: c.secondary, borderColor: c.primary }]} testID="sham-cash-steps">
      <Text style={[st.title, text]}>{ar ? `باقي تدفع ${amount} شام كاش` : `${amount} left to pay by Sham Cash`}</Text>
      <Text style={[st.body, text]}>
        {ar
          ? 'راسلنا عالواتساب لنبعتلك حساب المتجر، وبعد التحويل ابعت صورته. منبلّش تجهيز طلبك أول ما يوصلنا المبلغ.'
          : 'Message us on WhatsApp for the store account, then send a picture of the transfer. We start preparing once the money arrives.'}
      </Text>
      {phone ? (
        <Pressable
          accessibilityRole="link"
          onPress={() => {
            setFailed(false);
            Linking.openURL(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`).catch(() => setFailed(true));
          }}
          style={[st.button, { backgroundColor: c.foreground, flexDirection: ar ? 'row-reverse' : 'row' }]}
          testID="sham-cash-whatsapp"
        >
          <MaterialCommunityIcons name="whatsapp" size={19} color={c.card} />
          <Text style={[st.buttonText, { color: c.card }]}>{ar ? 'كمّل الدفع عالواتساب' : 'Continue on WhatsApp'}</Text>
        </Pressable>
      ) : null}
      {failed ? <Text style={[st.body, text]}>{ar ? `ما فتح الواتساب. رقمنا: \u2066+${phone}\u2069` : `WhatsApp did not open. Our number: +${phone}`}</Text> : null}
    </View>
  );
}

const st = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, padding: 15, gap: 8 },
  title: { fontFamily: 'Cairo_700Bold', fontSize: 14, lineHeight: 23 },
  body: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 21 },
  button: { minHeight: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 2 },
  buttonText: { fontFamily: 'Cairo_700Bold', fontSize: 13 },
});
