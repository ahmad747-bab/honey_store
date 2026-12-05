import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { Card, Notice, SectionHeader, s, useDir, type AccountSection, type Locale } from './shared';

const faq: Array<{ qAr: string; qEn: string; aAr: string; aEn: string; link?: AccountSection }> = [
  { qAr: 'كيف أتابع طلبي؟', qEn: 'How do I follow my order?', aAr: 'افتح "طلباتي" لرؤية حالة كل طلب وحالة الدفع وتفاصيله.', aEn: 'Open "My orders" to see each order status, payment status and details.', link: 'orders' },
  { qAr: 'كيف أدفع؟', qEn: 'How do I pay?', aAr: 'طريقة الدفع المتاحة حاليًا هي الدفع عند الاستلام.', aEn: 'The currently available method is cash on delivery.' },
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
      <Card style={{ padding: 16, gap: 8 }}>
        <Text style={[s.sectionTitle, { color: c.foreground, textAlign: d.textAlign }]}>{d.t('التواصل مع الدعم', 'Contact support')}</Text>
        <Notice locale={locale} icon="phone-off-outline" text={d.t('قنوات التواصل مع الدعم (هاتف، بريد، محادثة) غير متاحة حاليًا. ستُضاف هنا عند اعتمادها.', 'Support channels (phone, email, chat) are not available yet. They will be listed here once approved.')} />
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
