import { MaterialCommunityIcons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { AccountData } from '@workspace/api-client-react';
import { HoneyFlowMark } from '@/components/HoneyFlowMark';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { ABOUT } from '@/lib/about';
import { Button, Card, MenuRow, Notice, SectionHeader, s, useDir, type AccountSection, type Locale } from './shared';

const faq: Array<{ qAr: string; qEn: string; aAr: string; aEn: string; link?: AccountSection }> = [
  { qAr: 'كيف أتابع طلبي؟', qEn: 'How do I follow my order?', aAr: 'افتح "طلباتي" واختر الطلب، بتشوف مراحله خطوة بخطوة، ولما ينطلق المندوب بتتبعه على الخريطة.', aEn: 'Open "My orders" and pick the order to see every stage. Once the courier sets off you can follow them on the map.', link: 'orders' },
  { qAr: 'كيف أدفع؟', qEn: 'How do I pay?', aAr: 'كاش للمندوب لما يوصلك الطلب، أو تحويل شام كاش قبل التجهيز. بتختار الطريقة وقت إتمام الطلب.', aEn: 'Cash to the courier when the order arrives, or a Sham Cash transfer before we prepare it. You choose at checkout.' },
  { qAr: 'كيف أعدّل عنوان التوصيل؟', qEn: 'How do I edit a delivery address?', aAr: 'من "عناوين التوصيل" يمكنك الإضافة والتعديل والحذف وتعيين عنوان افتراضي.', aEn: 'From "Delivery addresses" you can add, edit, delete and set a default.', link: 'addresses' },
  { qAr: 'عندي محل أو صيدلية، كيف باخد أسعار خاصة؟', qEn: 'I run a shop or pharmacy. How do I get trade prices?', aAr: 'سجّل نشاطك من حسابك واكتب رقم السجل التجاري أو رقم النقابة. منراجع الطلب ومنخبرك بالإشعارات، وبعد الموافقة بتشوف أسعارك على كل منتج.', aEn: 'Register your business from your account with your commercial register or syndicate number. We review it and tell you in notifications. Once approved, your prices show on every product.' },
  { qAr: 'نسيت كلمة المرور', qEn: 'I forgot my password', aAr: 'من شاشة تسجيل الدخول اضغط «نسيت كلمة المرور؟» وبيوصلك رمز لتعمل وحدة جديدة. وإذا كنت داخل عحسابك، غيّرها من الإعدادات.', aEn: 'Tap “Forgot password?” on the sign-in screen to get a code and set a new one. If you are signed in, change it in Settings.', link: 'settings' },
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
                    <Text style={[s.body, { color: c.link, fontFamily: 'Cairo_700Bold', textAlign: d.textAlign }]}>{d.t('الانتقال', 'Go there')}</Text>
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
            'اكتبلنا سؤالك من النموذج، أو راسلنا على واتساب ومنرد عليك.',
            'Send us your question with the form, or message us on WhatsApp.',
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

const POLICY = [
  { ar: ['شو منجمع', 'اسمك وبريدك ورقم جوالك وعناوينك وطلباتك. ومن أصحاب المحلات والصيدليات: رقم السجل أو النقابة وصورته.'], en: ['What we collect', 'Your name, email, phone, addresses and orders. From shops and pharmacies: the register or syndicate number and its picture.'] },
  { ar: ['ليش منستعملها', 'لنوصّل طلبك، ونرد على رسائلك، ونبعتلك إشعارات طلبك.'], en: ['Why we use it', 'To deliver your order, answer your messages and send your order notifications.'] },
  { ar: ['مين بيشوفها', 'فريق المتجر، والمندوب بيشوف الاسم والرقم والعنوان للطلب اللي معه بس. ما منبيع بياناتك. والأسئلة اللي بتكتبها للمساعد بتمر على خدمة ذكاء اصطناعي ليقدر يجاوبك.'], en: ['Who sees it', 'The store team. The courier sees only the name, number and address of the order they carry. We do not sell your data. Questions you type to the assistant go through an AI service so it can answer.'] },
  { ar: ['الموقع والكاميرا', 'موقعك منستعمله بس لما تختاره للعنوان، والكاميرا بس لما تمسح عبوة أو تصوّر وثيقة.'], en: ['Location and camera', 'We use your location only when you pick it for an address, and the camera only when you scan a jar or photograph a document.'] },
  { ar: ['بدك تعدّل أو تحذف', 'عدّل بياناتك من حسابك، وإذا بدك نحذف الحساب راسلنا من «تواصل معنا».'], en: ['Change or delete', 'Edit your details in your account. To delete the account, write to us from “Contact Us”.'] },
  { ar: ['شروط الطلب', 'فيك تلغي الطلب قبل ما نبلّش نجهّزه. رسوم التوصيل حسب المحافظة، وبتبين بالفاتورة قبل ما تأكّد الطلب، والدفع كاش عند الاستلام أو شام كاش.'], en: ['Order terms', 'You can cancel before we start preparing. The delivery fee depends on your governorate and shows on the bill before you confirm. Payment is cash on delivery or Sham Cash.'] },
];

export function PrivacyView({ locale, onBack }: { locale: Locale; onBack: () => void }) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  return (
    <View style={{ gap: 14 }}>
      <SectionHeader locale={locale} title={d.t('الشروط وسياسة الخصوصية', 'Terms and privacy policy')} onBack={onBack} />
      <Card style={{ padding: 16, gap: 12 }}>
        {POLICY.map((part) => (
          <View key={part.en[0]} style={{ gap: 3 }}>
            <Text style={[s.sectionTitle, { color: c.foreground, textAlign: d.textAlign, writingDirection: d.writingDirection }]}>{d.isArabic ? part.ar[0] : part.en[0]}</Text>
            <Text style={[s.body, { color: c.foreground, textAlign: d.textAlign, writingDirection: d.writingDirection }]}>{d.isArabic ? part.ar[1] : part.en[1]}</Text>
          </View>
        ))}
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
          'من هون بتشوف بياناتك وبتعدّلها، وبتقرأ شو منعمل فيها.',
          'See and edit your details here, and read what we do with them.',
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
          value={account.user.email}
        />
        <StatusRow
          icon="phone-outline"
          label={d.t('رقم الهاتف', 'Phone number')}
          value={`\u2066${account.user.phone}\u2069`}
        />
      </Card>
      <Notice
        locale={locale}
        text={d.t(
          'إذا شكّيت إن حدا بيعرف كلمة المرور، غيّرها من هون.',
          'If you think someone knows your password, change it here.',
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
  const [open, setOpen] = useState<string | null>(ABOUT[0].key);
  const version = Constants.expoConfig?.version ?? '—';
  const appName = d.t('عسل إسراء الملكي', 'Esraa Royal Honey');
  return (
    <View style={{ gap: 14 }}>
      <SectionHeader locale={locale} title={d.t('حول عسل إسراء الملكي', 'About Esraa Royal Honey')} onBack={onBack} />
      <Card style={{ padding: 20, alignItems: 'center', gap: 10 }}>
        <HoneyFlowMark size={84} />
        <Text style={[s.sectionTitle, { color: c.foreground }]}>{appName}</Text>
        <Text style={[s.body, { color: c.mutedForeground, textAlign: 'center' }]}>
          {d.t(
            'عسل طبيعي ومنتجات الخلية للأفراد والتجار والصيدليات، منذ عام 1994.',
            'Natural honey and hive products for individuals, retailers and pharmacies, since 1994.',
          )}
        </Text>
      </Card>
      <Card>
        {ABOUT.map((part, i) => {
          const { title, lines } = part[locale];
          const shown = open === part.key;
          return (
            <View key={part.key} style={{ borderBottomWidth: i === ABOUT.length - 1 ? 0 : 1, borderBottomColor: c.border }}>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: shown }} onPress={() => setOpen(shown ? null : part.key)} testID={`about-${part.key}`}
                style={{ flexDirection: d.row, alignItems: 'center', gap: 12, padding: 16 }}>
                <MaterialCommunityIcons name={part.icon} size={21} color={c.primary} />
                <Text style={[s.sectionTitle, { flex: 1, color: c.foreground, textAlign: d.textAlign }]}>{title}</Text>
                <MaterialCommunityIcons name={shown ? 'chevron-up' : 'chevron-down'} size={18} color={c.foreground} />
              </Pressable>
              {shown ? (
                <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 9 }}>
                  {lines.map((line) => (
                    <View key={line} style={{ flexDirection: d.row, gap: 8 }}>
                      {part.list ? <MaterialCommunityIcons name="hexagon" size={11} color={c.primary} style={{ marginTop: 7 }} /> : null}
                      <Text style={[s.body, { flex: 1, color: c.foreground, textAlign: d.textAlign, writingDirection: d.writingDirection }]}>{line}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          );
        })}
      </Card>
      <Text style={[s.hint, { color: c.mutedForeground, textAlign: 'center' }]}>{d.t(`الإصدار ${version}`, `Version ${version}`)}</Text>
    </View>
  );
}
