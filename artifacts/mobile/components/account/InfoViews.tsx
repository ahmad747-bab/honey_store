import { MaterialCommunityIcons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { AccountData } from '@workspace/api-client-react';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { Button, Card, MenuRow, Notice, SectionHeader, s, useDir, type AccountSection, type Locale } from './shared';

const faq: Array<{ qAr: string; qEn: string; aAr: string; aEn: string; link?: AccountSection }> = [
  { qAr: 'كيف أتابع طلبي؟', qEn: 'How do I follow my order?', aAr: 'افتح "طلباتي" لرؤية حالة كل طلب وحالة الدفع وتفاصيله.', aEn: 'Open "My orders" to see each order status, payment status and details.', link: 'orders' },
  { qAr: 'كيف أدفع؟', qEn: 'How do I pay?', aAr: 'ستظهر طرق الدفع المتاحة عند إتمام الطلب. راجع الطريقة المعروضة قبل التأكيد.', aEn: 'Available payment methods appear at checkout. Review the displayed method before confirming.' },
  { qAr: 'كيف أعدّل عنوان التوصيل؟', qEn: 'How do I edit a delivery address?', aAr: 'من "عناوين التوصيل" يمكنك الإضافة والتعديل والحذف وتعيين عنوان افتراضي.', aEn: 'From "Delivery addresses" you can add, edit, delete and set a default.', link: 'addresses' },
  { qAr: 'متى تظهر الأسعار المهنية؟', qEn: 'When do professional prices appear?', aAr: 'تظهر للحسابات المهنية بعد اعتمادها من الإدارة فقط.', aEn: 'Only after a professional account is approved by administrators.' },
  { qAr: 'نسيت كلمة المرور', qEn: 'I forgot my password', aAr: 'استخدم "تغيير كلمة المرور" في الإعدادات لاستلام رمز إعادة التعيين.', aEn: 'Use "Change password" in Settings to receive a reset code.', link: 'settings' },
];

export function HelpView({ locale, onBack, onOpen }: { locale: Locale; onBack: () => void; onOpen: (s: AccountSection) => void }) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  const [open, setOpen] = useState<number | null>(0);
  return (
    <View style={{ gap: 14 }}>
      <SectionHeader locale={locale} title={d.t('المساعدة والدعم', 'Help & support')} onBack={onBack} />
      <Card>
        {faq.map((f, i) => (
          <View key={f.qEn} style={{ borderBottomWidth: i === faq.length - 1 ? 0 : 1, borderBottomColor: c.border }}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: open === i }} onPress={() => setOpen(open === i ? null : i)} testID={`help-faq-${i}`}
              style={{ flexDirection: d.row, alignItems: 'center', gap: 10, padding: 16 }}>
              <Text style={[s.body, { flex: 1, color: c.foreground, fontFamily: 'Cairo_600SemiBold', textAlign: d.textAlign }]}>{d.isArabic ? f.qAr : f.qEn}</Text>
              <MaterialCommunityIcons name={open === i ? 'chevron-up' : 'chevron-down'} size={18} color={c.foreground} />
            </Pressable>
            {open === i ? (
              <View style={{ paddingHorizontal: 16, paddingBottom: 14, gap: 8 }}>
                <Text style={[s.body, { color: c.mutedForeground, textAlign: d.textAlign }]}>{d.isArabic ? f.aAr : f.aEn}</Text>
                {f.link ? (
                  <Pressable accessibilityRole="link" onPress={() => onOpen(f.link as AccountSection)} testID={`help-faq-link-${i}`}>
                    <Text style={[s.body, { color: c.primary, fontFamily: 'Cairo_700Bold', textAlign: d.textAlign }]}>{d.t('الانتقال', 'Go there')}</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>
        ))}
      </Card>
      <Card style={{ padding: 16, gap: 10 }}>
        <Text style={[s.sectionTitle, { color: c.foreground, textAlign: d.textAlign }]}>{d.t('التواصل مع الدعم', 'Contact support')}</Text>
        <Text style={[s.body, { color: c.mutedForeground, textAlign: d.textAlign }]}>
          {d.t(
            'يمكنك إرسال استفسار عبر النموذج؛ ستظهر لك حالة إشعار بريد الدعم بعد الإرسال.',
            'Submit an inquiry using the form; it will show whether the support email notification was sent.',
          )}
        </Text>
        <Button
          label={d.t('تواصل معنا', 'Contact Us')}
          icon="headset"
          onPress={() => onOpen('contact')}
          testID="help-open-contact"
        />
      </Card>
    </View>
  );
}

export function PrivacyView({ locale, onBack }: { locale: Locale; onBack: () => void }) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  const para = (t: string, rtl: boolean) => (
    <Text style={[s.body, { color: c.foreground, writingDirection: rtl ? 'rtl' : 'ltr', textAlign: rtl ? 'right' : 'left' }]}>{t}</Text>
  );
  return (
    <View style={{ gap: 14 }}>
      <SectionHeader locale={locale} title={d.t('سياسة الخصوصية', 'Privacy policy')} onBack={onBack} />
      <Notice locale={locale} tone="error" icon="file-document-edit-outline" text={d.t('مسودة غير نهائية - تتطلب مراجعة قانونية واعتمادًا قبل النشر.', 'DRAFT - not final. Requires legal review and approval before publication.')} />
      <Card style={{ padding: 16, gap: 10 }}>
        <Text style={[s.sectionTitle, { color: c.foreground, textAlign: 'right', writingDirection: 'rtl' }]}>العربية (مسودة)</Text>
        {para('تجمع HoneyFlow البيانات التي تقدّمها عند إنشاء الحساب وإتمام الطلبات، مثل الاسم والبريد الإلكتروني ورقم الجوال والمدينة وعناوين التوصيل، وذلك لتشغيل الحساب وتنفيذ الطلبات.', true)}
        {para('مدد الاحتفاظ بالبيانات، والإجراءات الأمنية، وحقوق المستخدم، وطرق التواصل بشأن الخصوصية لم تُحدَّد أو تُعتمد بعد، ولا يُقصد بهذه المسودة تقديم أي التزام قانوني.', true)}
      </Card>
      <Card style={{ padding: 16, gap: 10 }}>
        <Text style={[s.sectionTitle, { color: c.foreground }]}>English (draft)</Text>
        {para('HoneyFlow collects the information you provide when creating an account and placing orders, such as name, email, phone number, city and delivery addresses, in order to operate your account and fulfil orders.', false)}
        {para('Data retention periods, security measures, user rights and privacy contact channels have not yet been defined or approved. This draft does not constitute any legal commitment.', false)}
      </Card>
    </View>
  );
}

export function PrivacyCenterView({
  locale,
  onBack,
  onOpen,
}: {
  locale: Locale;
  onBack: () => void;
  onOpen: (section: AccountSection) => void;
}) {
  const d = useDir(locale);
  return (
    <View style={{ gap: 14 }}>
      <SectionHeader locale={locale} title={d.t('الخصوصية', 'Privacy')} onBack={onBack} />
      <Notice
        locale={locale}
        text={d.t(
          'لا تتوفر حاليًا أدوات إضافية لإدارة البيانات من هذه الصفحة. يمكنك مراجعة بيانات حسابك أو قراءة سياسة الخصوصية.',
          'There are no additional data controls on this page yet. You can review your account details or read the privacy policy.',
        )}
      />
      <Card>
        <MenuRow
          locale={locale}
          icon="account-edit-outline"
          label={d.t('مراجعة بيانات الحساب', 'Review account details')}
          onPress={() => onOpen('personal')}
          testID="privacy-review-account"
        />
        <MenuRow
          locale={locale}
          icon="file-document-outline"
          label={d.t('سياسة الخصوصية', 'Privacy policy')}
          onPress={() => onOpen('privacy')}
          testID="privacy-open-policy"
          last
        />
      </Card>
    </View>
  );
}

export function SecurityView({
  locale,
  account,
  onBack,
  onOpen,
  onLogout,
}: {
  locale: Locale;
  account: AccountData;
  onBack: () => void;
  onOpen: (section: AccountSection) => void;
  onLogout: () => void;
}) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  const statusLabel = (verified: boolean) =>
    verified ? d.t('موثّق', 'Verified') : d.t('غير موثّق', 'Not verified');
  const StatusRow = ({ icon, label, value }: { icon: 'email-outline' | 'phone-outline'; label: string; value: string }) => (
    <View style={{ flexDirection: d.row, alignItems: 'center', gap: 12, minHeight: 58, paddingHorizontal: 16 }}>
      <MaterialCommunityIcons name={icon} size={19} color={c.primary} />
      <Text style={[s.body, { color: c.foreground, flex: 1, textAlign: d.textAlign }]}>{label}</Text>
      <Text style={[s.hint, { color: c.mutedForeground, textAlign: d.textAlign, maxWidth: '55%' }]} numberOfLines={1}>{value}</Text>
    </View>
  );
  return (
    <View style={{ gap: 14 }}>
      <SectionHeader locale={locale} title={d.t('أمان الحساب', 'Account security')} onBack={onBack} />
      <Card>
        <StatusRow
          icon="email-outline"
          label={d.t('البريد الإلكتروني', 'Email')}
          value={`${account.user.email} · ${statusLabel(account.user.emailVerified)}`}
        />
        <StatusRow
          icon="phone-outline"
          label={d.t('رقم الهاتف', 'Phone number')}
          value={`${account.user.phone} · ${statusLabel(account.user.phoneVerified)}`}
        />
      </Card>
      <Notice
        locale={locale}
        text={d.t(
          'تعرض هذه الصفحة معلومات التحقق الموجودة في حسابك فقط. لا تتوفر قائمة بالأجهزة أو الجلسات النشطة حاليًا.',
          'This page shows only verification information stored on your account. A list of active devices or sessions is not currently available.',
        )}
      />
      <Card>
        <MenuRow
          locale={locale}
          icon="lock-reset"
          label={d.t('تغيير كلمة المرور', 'Change password')}
          onPress={() => onOpen('password')}
          testID="security-change-password"
          last
        />
      </Card>
      <Button
        label={d.t('تسجيل الخروج من هذا الجهاز', 'Sign out from this device')}
        icon="logout"
        variant="danger"
        onPress={onLogout}
        testID="security-logout"
      />
    </View>
  );
}

export function AboutView({
  locale,
  onBack,
}: {
  locale: Locale;
  onBack: () => void;
}) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  const version = Constants.expoConfig?.version ?? '—';
  const appName = Constants.expoConfig?.name ?? 'HoneyFlow';
  return (
    <View style={{ gap: 14 }}>
      <SectionHeader locale={locale} title={d.t('حول HoneyFlow', 'About HoneyFlow')} onBack={onBack} />
      <Card style={{ padding: 20, alignItems: 'center', gap: 10 }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: c.secondary, alignItems: 'center', justifyContent: 'center' }}>
          <MaterialCommunityIcons name="hexagon-multiple-outline" size={30} color={c.foreground} />
        </View>
        <Text style={[s.sectionTitle, { color: c.foreground }]}>{appName}</Text>
        <Text style={[s.body, { color: c.mutedForeground, textAlign: 'center' }]}>
          {d.t(
            'منصة لعرض منتجات العسل وربط العملاء والمهنيين بالموردين.',
            'A marketplace for honey products that connects customers and professional buyers with suppliers.',
          )}
        </Text>
        <Text style={[s.hint, { color: c.mutedForeground }]}>{d.t(`الإصدار ${version}`, `Version ${version}`)}</Text>
      </Card>
    </View>
  );
}
