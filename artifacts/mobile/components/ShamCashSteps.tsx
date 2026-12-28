import { MaterialCommunityIcons } from '@expo/vector-icons';
import { formatSypAmount, getGetOrderQueryKey, useGetSupportContactChannels, type OrderDetails } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useState, type ComponentProps } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { DocumentField } from '@/components/account/DocumentField';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import type { BusinessDocument } from '@/lib/business-document';
import { copyText } from '@/lib/copy';
import { sendTransfer } from '@/lib/sham-cash';
import { useAuth } from '@/providers/AuthProvider';

type Icon = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Paying by Sham Cash: scan the store's code, transfer, then send the transaction number. The store confirms it. */
export function ShamCashSteps({ order, locale }: { order: OrderDetails; locale: 'ar' | 'en' }) {
  const c = useOnboardingColors();
  const client = useQueryClient();
  const { accessToken } = useAuth();
  const ar = locale === 'ar';
  const t = (arabic: string, english: string) => (ar ? arabic : english);
  const pay = order.shamCash;
  const [reference, setReference] = useState(pay?.reference ?? '');
  const [receipt, setReceipt] = useState<BusinessDocument | null>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const phone = useGetSupportContactChannels({ query: { retry: 1 } }).data?.channels.whatsapp?.contact?.replace(/\D/g, '') ?? '';
  if (!pay || pay.state === 'paid') return null;

  const amount = formatSypAmount(order.totalSyp, locale);
  const deadline = order.payBefore ? (ar ? order.paymentNoteAr : order.paymentNoteEn) : null;
  const row = ar ? 'row-reverse' : 'row';
  const text = { color: c.foreground, textAlign: ar ? 'right' : 'left', writingDirection: ar ? 'rtl' : 'ltr' } as const;
  const account = pay.account;

  const copy = async (key: string, value: string) => {
    if (!(await copyText(value).catch(() => false))) return;
    setCopied(key);
    setTimeout(() => setCopied(null), 1500);
  };

  const askOnWhatsapp = () => {
    const message = t(`مرحبا، بدي ادفع طلبي ${order.reference} شام كاش، المبلغ ${amount}.`, `Hello, I want to pay order ${order.reference} by Sham Cash. Amount: ${amount}.`);
    Linking.openURL(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`).catch(() => setError(t(`ما فتح الواتساب. رقمنا: \u2066+${phone}\u2069`, `WhatsApp did not open. Our number: +${phone}`)));
  };

  const send = async () => {
    if (busy || !accessToken) return;
    if (!reference.trim() && !receipt) {
      setError(t('اكتب رقم العملية أو حط صورة التحويل.', 'Enter the transaction number or add a picture.'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const updated = await sendTransfer(order.id, reference.trim(), receipt, accessToken);
      setEditing(false);
      setReceipt(null);
      client.setQueryData(getGetOrderQueryKey(order.id), updated);
      void client.invalidateQueries();
    } catch (reason) {
      const { status, data } = (reason ?? {}) as { status?: number; data?: { message?: string } | null };
      setError(status && status < 500 && data?.message ? data.message : t('ما وصل للمتجر. تأكد من الإنترنت وجرّب مرة تانية.', 'It did not reach the store. Check your connection and try again.'));
    } finally {
      setBusy(false);
    }
  };

  const line = (key: string, label: string, shown: string, value: string) => (
    <View key={key} style={[st.line, { backgroundColor: c.card, borderColor: c.border, flexDirection: row }]}>
      <View style={{ flex: 1 }}>
        <Text style={[st.small, text, { color: c.mutedForeground }]}>{label}</Text>
        <Text selectable style={[st.value, text]}>{key === 'amount' ? shown : `\u2066${shown}\u2069`}</Text>
      </View>
      <Pressable accessibilityLabel={`${t('نسخ', 'Copy')} ${label}`} accessibilityRole="button" hitSlop={6} onPress={() => void copy(key, value)} style={[st.copy, { backgroundColor: c.secondary }]} testID={`sham-cash-copy-${key}`}>
        <Text style={[st.copyText, { color: c.foreground }]}>{copied === key ? t('انتسخ', 'Copied') : t('نسخ', 'Copy')}</Text>
      </Pressable>
    </View>
  );

  const button = (label: string, icon: Icon, onPress: () => void, testID: string) => (
    <Pressable accessibilityRole="button" accessibilityState={{ busy }} disabled={busy} onPress={onPress} style={[st.button, { backgroundColor: c.foreground, flexDirection: row }]} testID={testID}>
      {busy ? <ActivityIndicator color={c.card} /> : <MaterialCommunityIcons color={c.card} name={icon} size={19} />}
      <Text style={[st.buttonText, { color: c.card }]}>{label}</Text>
    </Pressable>
  );

  const sent = pay.state === 'sent';
  return (
    <View style={[st.card, { backgroundColor: c.secondary, borderColor: c.primary }]} testID="sham-cash-steps">
      {sent ? (
        <View style={{ gap: 4 }} testID="sham-cash-sent">
          <Text style={[st.title, text]}>{t('وصلنا تحويلك، وعم نتأكد منه', 'We got your transfer and are checking it')}</Text>
          <Text style={[st.body, text]}>{t('منخبرك أول ما نتأكد، ومنبلّش تجهيز طلبك.', 'We will tell you once it is confirmed, then start preparing your order.')}</Text>
          {pay.reference ? <Text style={[st.body, text]}>{t(`رقم العملية: \u2066${pay.reference}\u2069`, `Transaction number: ${pay.reference}`)}</Text> : null}
        </View>
      ) : (
        <>
          <Text style={[st.title, text]}>{t(`باقي تدفع ${amount} شام كاش`, `${amount} left to pay by Sham Cash`)}</Text>
          {deadline ? <Text style={[st.body, text]} testID="sham-cash-deadline">{deadline}</Text> : null}
          {pay.state === 'again' ? (
            <Text accessibilityRole="alert" style={[st.body, text, { color: c.destructive, fontFamily: 'Cairo_700Bold' }]} testID="sham-cash-again">
              {t('ما لقينا تحويلك بحسابنا. تأكد إنه اكتمل، وابعت رقم العملية من جديد.', 'We could not find your transfer. Check that it went through, then send the number again.')}
            </Text>
          ) : null}
          {account ? (
            <>
              <Text style={[st.body, text]}>{account.qr
                ? t('1. افتح شام كاش وامسح الباركود. إذا عم تطلب من نفس الموبايل، انسخ رقم الحساب.', '1. Open Sham Cash and scan the code. If you are on that same phone, copy the account number.')
                : t('1. افتح شام كاش وحوّل عهالحساب.', '1. Open Sham Cash and send to this account.')}</Text>
              {account.qr ? (
                <View style={st.qrWrap}>
                  <Image accessibilityLabel={t('باركود حساب المتجر على شام كاش', 'Store account code on Sham Cash')} contentFit="contain" source={{ uri: account.qr, headers: { 'ngrok-skip-browser-warning': '1' } }} style={st.qr} testID="sham-cash-qr" />
                  <Pressable accessibilityRole="link" hitSlop={8} onPress={() => void Linking.openURL(account.qr as string).catch(() => undefined)} testID="sham-cash-open-qr">
                    <Text style={[st.link, { color: c.foreground }]}>{t('افتح صورة الباركود لتحفظها', 'Open the code image to save it')}</Text>
                  </Pressable>
                </View>
              ) : null}
              {line('number', t('رقم الحساب', 'Account number'), account.number, account.number.replace(/\s/g, ''))}
              {account.address ? line('address', t('عنوان الحساب', 'Account address'), account.address, account.address) : null}
              {line('amount', t('المبلغ', 'Amount'), amount, String(Number(order.totalSyp)))}
              <Text style={[st.body, text]}>{t(`باسم: ${account.name}`, `Name: ${account.name}`)}</Text>
            </>
          ) : phone ? (
            <>
              <Text style={[st.body, text]}>{t('1. راسلنا عالواتساب لنبعتلك حساب المتجر، وحوّل المبلغ.', '1. Message us on WhatsApp for the store account, then transfer the amount.')}</Text>
              {button(t('اطلب الحساب عالواتساب', 'Ask on WhatsApp'), 'whatsapp', askOnWhatsapp, 'sham-cash-whatsapp')}
            </>
          ) : null}
        </>
      )}

      {sent && !editing ? (
        <Pressable accessibilityRole="button" hitSlop={8} onPress={() => { setReference(pay.reference ?? ''); setEditing(true); }} testID="sham-cash-edit">
          <Text style={[st.link, { color: c.foreground, textAlign: text.textAlign }]}>{t('صحّح اللي بعته', 'Correct what I sent')}</Text>
        </Pressable>
      ) : (
        <View style={{ gap: 9 }}>
          <Text style={[st.body, text]}>{sent ? t('ابعته من جديد:', 'Send it again:') : t('2. بعد التحويل، ابعت رقم العملية أو صورتها. وحدة منهم بتكفي.', '2. After the transfer, send its number or a picture. One is enough.')}</Text>
          <TextInput
            accessibilityLabel={t('رقم العملية', 'Transaction number')}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={100}
            onChangeText={setReference}
            placeholder={t('رقم العملية', 'Transaction number')}
            placeholderTextColor={c.mutedForeground}
            style={[st.input, { backgroundColor: c.card, borderColor: c.border, color: c.foreground, textAlign: text.textAlign }]}
            testID="sham-cash-reference"
            value={reference}
          />
          <DocumentField hasSaved={false} hint={t('لقطة شاشة من شام كاش بعد التحويل.', 'A screenshot from Sham Cash after the transfer.')} isArabic={ar} label={t('صورة التحويل', 'Picture of the transfer')} onChange={setReceipt} value={receipt} />
          {button(t('ابعت للمتجر', 'Send to the store'), 'send', () => void send(), 'sham-cash-send')}
        </View>
      )}
      {error ? <Text accessibilityRole="alert" style={[st.body, text, { color: c.destructive }]} testID="sham-cash-error">{error}</Text> : null}
    </View>
  );
}

const st = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, padding: 15, gap: 10 },
  title: { fontFamily: 'Cairo_700Bold', fontSize: 14, lineHeight: 23 },
  body: { fontFamily: 'Cairo_400Regular', fontSize: 12.5, lineHeight: 21 },
  small: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 17 },
  value: { fontFamily: 'Cairo_700Bold', fontSize: 13.5, lineHeight: 22 },
  qrWrap: { alignItems: 'center', gap: 6 },
  qr: { width: 220, height: 220, borderRadius: 16, backgroundColor: '#fff' },
  link: { fontFamily: 'Cairo_600SemiBold', fontSize: 12, lineHeight: 20, textDecorationLine: 'underline' },
  line: { borderWidth: 1, borderRadius: 13, paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center', gap: 10 },
  copy: { borderRadius: 11, minHeight: 38, minWidth: 62, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  copyText: { fontFamily: 'Cairo_700Bold', fontSize: 12 },
  input: { minHeight: 46, borderWidth: 1, borderRadius: 13, paddingHorizontal: 12, fontFamily: 'Cairo_600SemiBold', fontSize: 14 },
  button: { minHeight: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 8 },
  buttonText: { fontFamily: 'Cairo_700Bold', fontSize: 13 },
});
