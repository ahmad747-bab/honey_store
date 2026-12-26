import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { DeliveryFailure } from '@workspace/api-client-react';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { DELIVERY_FAILURES, type DeliveryFailureKey } from '@/lib/delivery-failure';

type Locale = 'ar' | 'en';

/** The order did not reach the customer: what the courier said, until the store decides. */
export function FailedNotice({ failed, locale }: { failed: DeliveryFailure; locale: Locale }) {
  const colors = useOnboardingColors();
  const isArabic = locale === 'ar';
  const textAlign = isArabic ? 'right' : 'left';
  return (
    <View style={[styles.notice, { backgroundColor: colors.muted, flexDirection: isArabic ? 'row-reverse' : 'row' }]} testID="delivery-failed-notice">
      <MaterialCommunityIcons color={colors.destructive} name="alert-circle-outline" size={20} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.title, { color: colors.destructive, textAlign }]}>{[isArabic ? failed.reasonAr : failed.reasonEn, failed.note].filter(Boolean).join(isArabic ? '، ' : ', ')}</Text>
        <Text style={[styles.body, { color: colors.foreground, textAlign }]}>
          {isArabic ? 'خبّرنا المتجر. خلّي الطلب معك لحتى يرد عليك.' : 'The store knows. Keep the order with you until they answer.'}
        </Text>
      </View>
    </View>
  );
}

/** Asks for the reason and an optional note, then tells the store. */
export function FailureForm({ locale, busy, onSend, onCancel }: { locale: Locale; busy: boolean; onSend: (reason: DeliveryFailureKey, note: string) => void; onCancel: () => void }) {
  const colors = useOnboardingColors();
  const isArabic = locale === 'ar';
  const textAlign = isArabic ? 'right' : 'left';
  const [reason, setReason] = useState<DeliveryFailureKey | null>(null);
  const [note, setNote] = useState('');
  return (
    <View style={[styles.form, { backgroundColor: colors.secondary, borderColor: colors.border }]} testID="delivery-failure-form">
      <Text style={[styles.title, { color: colors.foreground, textAlign }]}>{isArabic ? 'ليش ما قدرت تسلّم؟' : 'Why could you not deliver it?'}</Text>
      {DELIVERY_FAILURES.map((option) => {
        const chosen = option.key === reason;
        return (
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked: chosen }}
            key={option.key}
            onPress={() => setReason(option.key)}
            style={[styles.option, { backgroundColor: colors.card, borderColor: chosen ? colors.primary : colors.border, flexDirection: isArabic ? 'row-reverse' : 'row' }]}
            testID={`delivery-failure-${option.key}`}
          >
            <MaterialCommunityIcons color={chosen ? colors.primary : colors.mutedForeground} name={chosen ? 'radiobox-marked' : 'radiobox-blank'} size={20} />
            <Text style={[styles.optionText, { color: colors.foreground, textAlign, fontFamily: chosen ? 'Cairo_700Bold' : 'Cairo_500Medium' }]}>{isArabic ? option.ar : option.en}</Text>
          </Pressable>
        );
      })}
      <TextInput
        accessibilityLabel={isArabic ? 'ملاحظة للمتجر' : 'Note for the store'}
        maxLength={200}
        onChangeText={setNote}
        placeholder={isArabic ? 'بدك تضيف شي؟ مثلاً: قال تعا بكرا العصر' : 'Anything to add?'}
        placeholderTextColor={colors.mutedForeground}
        style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground, textAlign }]}
        testID="delivery-failure-note"
        value={note}
      />
      <View style={{ flexDirection: isArabic ? 'row-reverse' : 'row', gap: 8 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ busy, disabled: busy || reason === null }}
          disabled={busy || reason === null}
          onPress={() => reason && onSend(reason, note.trim())}
          style={[styles.button, { flex: 2, backgroundColor: colors.foreground, opacity: busy || reason === null ? 0.5 : 1 }]}
          testID="delivery-failure-send"
        >
          <Text style={[styles.buttonText, { color: colors.card }]}>{isArabic ? 'خبّر المتجر' : 'Tell the store'}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={busy} onPress={onCancel} style={[styles.button, { flex: 1, backgroundColor: colors.card, borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth }]} testID="delivery-failure-cancel">
          <Text style={[styles.buttonText, { color: colors.foreground }]}>{isArabic ? 'رجوع' : 'Back'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { alignItems: 'flex-start', borderRadius: 14, gap: 9, padding: 12 },
  title: { fontFamily: 'Cairo_700Bold', fontSize: 13, lineHeight: 21 },
  body: { fontFamily: 'Cairo_400Regular', fontSize: 11.5, lineHeight: 19 },
  form: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, gap: 8, padding: 12 },
  option: { alignItems: 'center', borderRadius: 13, borderWidth: 1.5, gap: 9, minHeight: 46, paddingHorizontal: 12 },
  optionText: { flex: 1, fontSize: 12.5, lineHeight: 20 },
  input: { borderRadius: 13, borderWidth: 1, fontFamily: 'Cairo_400Regular', fontSize: 12.5, minHeight: 46, paddingHorizontal: 12 },
  button: { alignItems: 'center', borderRadius: 13, justifyContent: 'center', minHeight: 46 },
  buttonText: { fontFamily: 'Cairo_700Bold', fontSize: 12.5 },
});
