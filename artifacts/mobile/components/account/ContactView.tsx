import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  useGetSupportContactChannels,
  useSubmitSupportMessage,
  type AccountData,
  type SupportContactChannel,
  type SupportEmailNotificationStatus,
  type SupportInquiryType,
} from '@workspace/api-client-react';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import {
  Button,
  Card,
  Notice,
  SectionHeader,
  errorMessage,
  s,
  useDir,
  type IconName,
  type Locale,
} from './shared';

type InquiryOption = {
  value: SupportInquiryType;
  ar: string;
  en: string;
  orderRelated?: boolean;
};

const INQUIRY_OPTIONS: InquiryOption[] = [
  { value: 'general', ar: 'استفسار عام', en: 'General inquiry' },
  { value: 'order_issue', ar: 'مشكلة في طلب', en: 'Order issue', orderRelated: true },
  { value: 'payment_issue', ar: 'مشكلة في الدفع', en: 'Payment issue', orderRelated: true },
  { value: 'quotation_inquiry', ar: 'استفسار عن عرض سعر', en: 'Quotation inquiry' },
  { value: 'delivery_issue', ar: 'مشكلة في التوصيل', en: 'Delivery issue', orderRelated: true },
  { value: 'account_inquiry', ar: 'استفسار عن الحساب', en: 'Account inquiry' },
  { value: 'complaint_suggestion', ar: 'شكوى أو اقتراح', en: 'Complaint or suggestion' },
  { value: 'other', ar: 'أخرى', en: 'Other' },
];

type FieldKey = 'fullName' | 'email' | 'inquiryType' | 'orderReference' | 'subject' | 'message';
type FieldErrors = Partial<Record<FieldKey, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ORDER_REF_PATTERN = /^#?HF-[A-Za-z0-9-]{4,28}$/;

function createIdempotencyKey(): string {
  const partA = Date.now().toString(36);
  const partB = Math.random().toString(36).slice(2, 12);
  const partC = Math.random().toString(36).slice(2, 12);
  return `sup-${partA}-${partB}-${partC}`;
}

function buildChannelUrl(kind: 'whatsapp' | 'email' | 'phone', contact: string): string | null {
  const trimmed = contact.trim();
  if (!trimmed) return null;
  if (kind === 'whatsapp') {
    const digits = trimmed.replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 15) return null;
    return `https://wa.me/${digits}`;
  }
  if (kind === 'email') {
    if (!EMAIL_PATTERN.test(trimmed)) return null;
    return `mailto:${encodeURIComponent(trimmed)}`;
  }
  const normalized = trimmed.replace(/[\s()-]+/g, '');
  if (!/^\+?[0-9]{8,15}$/.test(normalized)) return null;
  return `tel:${normalized}`;
}

function ChannelCard({
  locale,
  title,
  fallbackSubtitle,
  channel,
  icon,
  badgeBg,
  iconColor,
  onPress,
  testID,
}: {
  locale: Locale;
  title: string;
  fallbackSubtitle: string;
  channel?: SupportContactChannel;
  icon: IconName;
  badgeBg: string;
  iconColor: string;
  onPress: () => void;
  testID: string;
}) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  const enabled = Boolean(channel?.enabled && channel?.contact);
  const subtitle = enabled
    ? [channel?.description, channel?.contact].filter(Boolean).join(' · ')
    : channel?.description || fallbackSubtitle;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: false }}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        st.channelCard,
        {
          backgroundColor: pressed ? c.muted : c.card,
          borderColor: c.border,
          flexDirection: d.row,
        },
      ]}
    >
      <View style={[st.channelBadge, { backgroundColor: badgeBg }]}>
        <MaterialCommunityIcons name={icon} size={22} color={iconColor} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <View style={{ flexDirection: d.row, alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <Text
            style={[
              st.channelTitle,
              { color: c.foreground, textAlign: d.textAlign, writingDirection: d.writingDirection },
            ]}
          >
            {title}
          </Text>
          {!enabled ? (
            <View style={[st.unconfiguredPill, { backgroundColor: c.muted }]}>
              <Text style={[st.unconfiguredText, { color: c.mutedForeground }]}>
                {d.t('غير مهيأ', 'Not configured')}
              </Text>
            </View>
          ) : null}
        </View>
        <Text
          style={[
            st.channelSubtitle,
            { color: c.mutedForeground, textAlign: d.textAlign, writingDirection: d.writingDirection },
          ]}
        >
          {subtitle}
        </Text>
      </View>
      <MaterialCommunityIcons name={d.chevron} size={20} color={enabled ? c.foreground : c.mutedForeground} />
    </Pressable>
  );
}

export function ContactView({
  locale,
  account,
  initialOrderReference,
  onBack,
}: {
  locale: Locale;
  account: AccountData | null;
  initialOrderReference?: string | null;
  onBack: () => void;
}) {
  const c = useOnboardingColors();
  const d = useDir(locale);

  const channelsQuery = useGetSupportContactChannels({
    query: { retry: 1 },
  });
  const submitMutation = useSubmitSupportMessage();

  const [fullName, setFullName] = useState(account?.user.fullName ?? '');
  const [email, setEmail] = useState(account?.user.email ?? '');
  const [inquiryType, setInquiryType] = useState<SupportInquiryType | null>(
    initialOrderReference ? 'order_issue' : null,
  );
  const [orderReference, setOrderReference] = useState(initialOrderReference ?? '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const [pickerOpen, setPickerOpen] = useState(false);
  const [channelNotice, setChannelNotice] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submission, setSubmission] = useState<{
    reference: string;
    emailNotification: SupportEmailNotificationStatus;
  } | null>(null);

  const prefilledAccountId = useRef<string | null>(account?.user.id ?? null);
  const submittingRef = useRef(false);
  const idempotencyKeyRef = useRef(createIdempotencyKey());

  useEffect(() => {
    const nextId = account?.user.id ?? null;
    if (nextId && nextId !== prefilledAccountId.current) {
      prefilledAccountId.current = nextId;
      setFullName((prev) => prev || account?.user.fullName || '');
      setEmail((prev) => prev || account?.user.email || '');
    }
  }, [account]);

  const clearFieldError = (key: FieldKey) => {
    idempotencyKeyRef.current = createIdempotencyKey();
    setSubmitError(null);
    setFieldErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
  };

  const selectedInquiry = INQUIRY_OPTIONS.find((opt) => opt.value === inquiryType) ?? null;
  const channels = channelsQuery.data?.channels;

  const handleChannelPress = async (
    kind: 'whatsapp' | 'email' | 'phone',
    channel?: SupportContactChannel,
  ) => {
    setChannelNotice(null);
    if (!channel?.enabled || !channel.contact) {
      const label =
        kind === 'whatsapp'
          ? d.t('واتساب', 'WhatsApp')
          : kind === 'email'
            ? d.t('البريد الإلكتروني', 'Email')
            : d.t('الاتصال الهاتفي', 'Phone support');
      setChannelNotice(
        d.t(
          `قناة ${label} غير مهيأة حاليًا من قِبل الإدارة. يمكنك إرسال رسالتك عبر النموذج أدناه.`,
          `${label} is not configured by administrators yet. You can send your message using the form below.`,
        ),
      );
      return;
    }

    const url = buildChannelUrl(kind, channel.contact);
    if (!url) {
      setChannelNotice(
        d.t(
          'بيانات هذه القناة غير صالحة حاليًا. استخدم نموذج إرسال الرسالة أدناه.',
          'This channel configuration is invalid right now. Please use the message form below.',
        ),
      );
      return;
    }

    try {
      const supported = await Linking.canOpenURL(url);
      if (!supported) {
        setChannelNotice(
          d.t(
            'لا يتوفر تطبيق مناسب على هذا الجهاز لفتح القناة المختارة.',
            'No compatible app is available on this device to open the selected channel.',
          ),
        );
        return;
      }
      await Linking.openURL(url);
    } catch {
      setChannelNotice(
        d.t(
          'تعذر فتح قناة التواصل على هذا الجهاز. يمكنك استخدام النموذج أدناه.',
          'Could not open this contact channel on your device. You can use the form below.',
        ),
      );
    }
  };

  const validateForm = (): FieldErrors => {
    const errors: FieldErrors = {};
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const trimmedOrder = orderReference.trim();
    const trimmedSubject = subject.trim();
    const trimmedMessage = message.trim();

    if (trimmedName.length < 2) {
      errors.fullName = d.t('يرجى إدخال الاسم الكامل (حرفان على الأقل).', 'Enter your full name (at least 2 characters).');
    } else if (trimmedName.length > 160) {
      errors.fullName = d.t('الاسم الكامل طويل جدًا.', 'Full name is too long.');
    }

    if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
      errors.email = d.t('يرجى إدخال بريد إلكتروني صحيح.', 'Enter a valid email address.');
    }

    if (!inquiryType) {
      errors.inquiryType = d.t('يرجى اختيار نوع الاستفسار.', 'Select an inquiry type.');
    }

    if (trimmedOrder && !ORDER_REF_PATTERN.test(trimmedOrder)) {
      errors.orderReference = d.t(
        'صيغة رقم الطلب غير صحيحة (مثال: HF-2026-1048).',
        'Invalid order reference format (example: HF-2026-1048).',
      );
    }

    if (trimmedSubject.length < 3) {
      errors.subject = d.t('يرجى كتابة موضوع موجز (3 أحرف على الأقل).', 'Enter a short subject (at least 3 characters).');
    } else if (trimmedSubject.length > 120) {
      errors.subject = d.t('موضوع الرسالة يجب ألا يتجاوز 120 حرفًا.', 'Subject must be 120 characters or fewer.');
    }

    if (trimmedMessage.length < 20) {
      errors.message = d.t(
        'يرجى توضيح تفاصيل الرسالة (20 حرفًا على الأقل).',
        'Please provide at least 20 characters describing your inquiry.',
      );
    } else if (trimmedMessage.length > 3000) {
      errors.message = d.t('تفاصيل الرسالة يجب ألا تتجاوز 3000 حرف.', 'Message details must be 3000 characters or fewer.');
    }

    return errors;
  };

  const handleSubmit = async () => {
    if (submittingRef.current || submitMutation.isPending) return;
    setSubmitError(null);
    const errors = validateForm();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0 || !inquiryType) return;

    submittingRef.current = true;
    try {
      const result = await submitMutation.mutateAsync({
        data: {
          fullName: fullName.trim(),
          email: email.trim(),
          inquiryType,
          orderReference: orderReference.trim() ? orderReference.trim() : null,
          subject: subject.trim(),
          message: message.trim(),
          idempotencyKey: idempotencyKeyRef.current,
        },
      });
      setSubmission({
        reference: result.reference,
        emailNotification: result.emailNotification,
      });
      setFieldErrors({});
      idempotencyKeyRef.current = createIdempotencyKey();
    } catch (error) {
      const apiErr = error as {
        status?: number;
        data?: { code?: string; message?: string; field?: string | null };
      } | null;
      const code = apiErr?.data?.code;
      const field = apiErr?.data?.field as FieldKey | undefined;

      if (code === 'RATE_LIMITED' || apiErr?.status === 429) {
        setSubmitError(
          d.t(
            'أرسلت عدة رسائل خلال وقت قصير. يرجى الانتظار قليلًا ثم المحاولة مجددًا.',
            'You have sent several messages recently. Please wait a bit before trying again.',
          ),
        );
      } else if (code === 'DUPLICATE_SUPPORT_MESSAGE') {
        setSubmitError(
          d.t(
            'تم إرسال رسالة مطابقة مؤخرًا. إذا كان لديك تفاصيل إضافية يرجى تعديل الرسالة.',
            'An identical message was already submitted recently. Edit your message if you have new details.',
          ),
        );
      } else if (code === 'INVALID_ORDER_REFERENCE') {
        setFieldErrors((prev) => ({
          ...prev,
          orderReference: d.t(
            'تعذر التحقق من رقم الطلب لهذا الحساب أو البريد الإلكتروني.',
            'Could not verify this order reference for your account or email.',
          ),
        }));
      } else if (code === 'SENSITIVE_DATA_REJECTED') {
        setFieldErrors((prev) => ({
          ...prev,
          message: d.t(
            'يرجى عدم إدخال أرقام بطاقات الدفع أو كلمات المرور داخل رسالة الدعم.',
            'Do not include payment card numbers or passwords in support messages.',
          ),
        }));
      } else if (field && ['fullName', 'email', 'orderReference', 'subject', 'message'].includes(field)) {
        setFieldErrors((prev) => ({
          ...prev,
          [field]: errorMessage(error, d.t('يرجى مراجعة هذا الحقل.', 'Please check this field.')),
        }));
      } else {
        setSubmitError(
          errorMessage(
            error,
            d.t(
              'تعذر إرسال الرسالة حاليًا. تحقق من اتصالك بالإنترنت وحاول مجددًا — لم يتم مسح بيانات النموذج.',
              'Could not send your message right now. Check your connection and try again — your form entries were kept.',
            ),
          ),
        );
      }
    } finally {
      submittingRef.current = false;
    }
  };

  const resetForNewMessage = () => {
    setSubmission(null);
    setSubject('');
    setMessage('');
    setOrderReference('');
    setInquiryType(null);
    setFieldErrors({});
    setSubmitError(null);
    idempotencyKeyRef.current = createIdempotencyKey();
  };

  const renderFieldLabel = (label: string, required?: boolean) => (
    <Text
      style={[
        s.fieldLabel,
        { color: c.foreground, textAlign: d.textAlign, writingDirection: d.writingDirection },
      ]}
    >
      {label}
      {required ? <Text style={{ color: c.destructive }}> *</Text> : null}
    </Text>
  );

  const renderFieldError = (msg?: string) =>
    msg ? (
      <Text
        accessibilityRole="alert"
        style={[
          st.errorText,
          { color: c.destructive, textAlign: d.textAlign, writingDirection: d.writingDirection },
        ]}
      >
        {msg}
      </Text>
    ) : null;

  return (
    <View style={{ gap: 18 }}>
      <SectionHeader locale={locale} title={d.t('تواصل معنا', 'Contact Us')} onBack={onBack} />

      {/* Welcome Banner matching Stitch Screen 38 */}
      <View
        style={[
          st.welcomeBanner,
          { backgroundColor: c.secondary, borderColor: c.border, flexDirection: d.row },
        ]}
        testID="contact-welcome-banner"
      >
        <View style={[st.welcomeIconBadge, { backgroundColor: c.card }]}>
          <MaterialCommunityIcons name="headset" size={22} color={c.foreground} />
        </View>
        <Text
          style={[
            st.welcomeText,
            { color: c.foreground, textAlign: d.textAlign, writingDirection: d.writingDirection },
          ]}
        >
          {d.t(
            'نحن هنا لمساعدتك. يسعد فريق عسل إسراء الملكي بالإجابة عن استفساراتك.',
            'We are here to help. The Esraa Royal Honey team is happy to answer your inquiries.',
          )}
        </Text>
      </View>

      {/* Part 1: Direct Contact Channels */}
      <View style={{ gap: 10 }}>
        <Text
          style={[
            st.sectionHeading,
            { color: c.foreground, textAlign: d.textAlign, writingDirection: d.writingDirection },
          ]}
        >
          {d.t('قنوات التواصل المباشر', 'Direct contact channels')}
        </Text>

        <ChannelCard
          locale={locale}
          title={d.t('واتساب', 'WhatsApp')}
          fallbackSubtitle={d.t(
            'رقم الواتساب المعتمد (قابل للتهيئة من لوحة الإدارة)',
            'Official WhatsApp number (configurable from admin panel)',
          )}
          channel={channels?.whatsapp}
          icon="message-text-outline"
          badgeBg={c.success}
          iconColor={c.successForeground}
          onPress={() => void handleChannelPress('whatsapp', channels?.whatsapp)}
          testID="contact-channel-whatsapp"
        />

        <ChannelCard
          locale={locale}
          title={d.t('البريد الإلكتروني', 'Email')}
          fallbackSubtitle={d.t(
            'بريد الدعم الرسمي (قابل للتهيئة من لوحة الإدارة)',
            'Official support email (configurable from admin panel)',
          )}
          channel={channels?.email}
          icon="email-outline"
          badgeBg={c.secondary}
          iconColor={c.foreground}
          onPress={() => void handleChannelPress('email', channels?.email)}
          testID="contact-channel-email"
        />

        <ChannelCard
          locale={locale}
          title={d.t('الاتصال الهاتفي', 'Phone call')}
          fallbackSubtitle={d.t(
            'رقم خدمة العملاء (قابل للتهيئة من لوحة الإدارة)',
            'Customer service phone (configurable from admin panel)',
          )}
          channel={channels?.phone}
          icon="phone-outline"
          badgeBg={c.muted}
          iconColor={c.foreground}
          onPress={() => void handleChannelPress('phone', channels?.phone)}
          testID="contact-channel-phone"
        />

        {channelNotice ? <Notice locale={locale} text={channelNotice} icon="information-outline" /> : null}
        {channelsQuery.isError ? (
          <Notice
            locale={locale}
            text={d.t(
              'تعذر تحميل حالة قنوات التواصل المباشر حاليًا. يمكنك إرسال رسالة عبر النموذج أدناه.',
              'Could not load direct channel settings right now. You can still submit the form below.',
            )}
          />
        ) : null}
      </View>

      {/* Part 2: Message Form */}
      <Card style={st.formCard}>
        <Text
          style={[
            st.formTitle,
            { color: c.foreground, textAlign: d.textAlign, writingDirection: d.writingDirection },
          ]}
        >
          {d.t('أرسل لنا رسالة', 'Send us a message')}
        </Text>

        {submission ? (
          <View style={{ gap: 14 }} testID="contact-success-card">
            <View style={[st.successBox, { backgroundColor: c.success, borderColor: c.border }]}>
              <MaterialCommunityIcons name="check-circle-outline" size={32} color={c.successForeground} />
              <Text style={[st.successTitle, { color: c.successForeground }]}>
                {d.t('تم استلام رسالتك بنجاح', 'Your message was received')}
              </Text>
              <Text style={[st.successRefLabel, { color: c.successForeground }]}>
                {d.t('الرقم المرجعي للرسالة', 'Support reference number')}
              </Text>
              <Text selectable style={[st.successRef, { color: c.successForeground }]} testID="contact-reference-number">
                {submission.reference}
              </Text>
            </View>

            <Notice
              locale={locale}
              tone={submission.emailNotification === 'sent' ? 'success' : 'info'}
              text={
                submission.emailNotification === 'sent'
                  ? d.t(
                      'تم حفظ الرسالة في النظام وإرسال إشعار بها إلى بريد الدعم الرسمي.',
                      'Your message was saved and the official support inbox was notified by email.',
                    )
                  : submission.emailNotification === 'failed'
                    ? d.t(
                        'تم حفظ رسالتك في النظام بنجاح، لكن تعذر إكمال إشعار البريد الإلكتروني حاليًا.',
                        'Your message was saved in our system, but the email notification could not be delivered.',
                      )
                    : d.t(
                        'تم حفظ رسالتك في النظام بنجاح. إشعار البريد الإلكتروني غير مفعّل حتى تهيئ الإدارة بريد الدعم الرسمي.',
                        'Your message was saved in our system. Email notifications will activate once administrators configure the official support email.',
                      )
              }
            />

            <Button
              label={d.t('إرسال رسالة أخرى', 'Send another message')}
              variant="outline"
              onPress={resetForNewMessage}
              testID="contact-send-another"
            />
          </View>
        ) : (
          <View style={{ gap: 14 }}>
            {/* Full Name */}
            <View style={{ gap: 6 }}>
              {renderFieldLabel(d.t('الاسم', 'Full name'), true)}
              <TextInput
                value={fullName}
                onChangeText={(value) => {
                  setFullName(value);
                  clearFieldError('fullName');
                }}
                placeholder={d.t('أدخل اسمك الكامل', 'Enter your full name')}
                placeholderTextColor={c.mutedForeground}
                autoComplete="name"
                textContentType="name"
                maxLength={160}
                editable={!submitMutation.isPending}
                style={[
                  s.input,
                  {
                    backgroundColor: c.card,
                    borderColor: fieldErrors.fullName ? c.destructive : c.border,
                    color: c.foreground,
                    textAlign: d.textAlign,
                    writingDirection: d.writingDirection,
                  },
                ]}
                testID="contact-input-name"
              />
              {renderFieldError(fieldErrors.fullName)}
            </View>

            {/* Email */}
            <View style={{ gap: 6 }}>
              {renderFieldLabel(d.t('البريد الإلكتروني', 'Email'), true)}
              <TextInput
                value={email}
                onChangeText={(value) => {
                  setEmail(value);
                  clearFieldError('email');
                }}
                placeholder={d.t('أدخل بريدك الإلكتروني', 'Enter your email address')}
                placeholderTextColor={c.mutedForeground}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                maxLength={254}
                editable={!submitMutation.isPending}
                style={[
                  s.input,
                  {
                    backgroundColor: c.card,
                    borderColor: fieldErrors.email ? c.destructive : c.border,
                    color: c.foreground,
                    textAlign: d.textAlign,
                    writingDirection: 'ltr',
                  },
                ]}
                testID="contact-input-email"
              />
              {renderFieldError(fieldErrors.email)}
            </View>

            {/* Inquiry Type */}
            <View style={{ gap: 6 }}>
              {renderFieldLabel(d.t('نوع الاستفسار', 'Inquiry type'), true)}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={d.t('اختر نوع الاستفسار', 'Select inquiry type')}
                disabled={submitMutation.isPending}
                onPress={() => setPickerOpen(true)}
                style={[
                  s.input,
                  st.pickerTrigger,
                  {
                    backgroundColor: c.card,
                    borderColor: fieldErrors.inquiryType ? c.destructive : c.border,
                    flexDirection: d.row,
                  },
                ]}
                testID="contact-select-inquiry-type"
              >
                <Text
                  style={[
                    st.pickerValue,
                    {
                      color: selectedInquiry ? c.foreground : c.mutedForeground,
                      textAlign: d.textAlign,
                      writingDirection: d.writingDirection,
                    },
                  ]}
                >
                  {selectedInquiry
                    ? d.isArabic
                      ? selectedInquiry.ar
                      : selectedInquiry.en
                    : d.t('اختر نوع الاستفسار', 'Choose inquiry type')}
                </Text>
                <MaterialCommunityIcons name="chevron-down" size={20} color={c.mutedForeground} />
              </Pressable>
              {renderFieldError(fieldErrors.inquiryType)}
            </View>

            {/* Optional Order Reference */}
            <View style={{ gap: 6 }}>
              {renderFieldLabel(
                selectedInquiry?.orderRelated
                  ? d.t('رقم الطلب (مفضّل لهذا النوع)', 'Order reference (recommended)')
                  : d.t('رقم الطلب (اختياري)', 'Order reference (optional)'),
              )}
              <TextInput
                value={orderReference}
                onChangeText={(value) => {
                  setOrderReference(value);
                  clearFieldError('orderReference');
                }}
                placeholder={d.t('مثال: HF-2026-1048', 'Example: HF-2026-1048')}
                placeholderTextColor={c.mutedForeground}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={32}
                editable={!submitMutation.isPending}
                style={[
                  s.input,
                  {
                    backgroundColor: c.card,
                    borderColor: fieldErrors.orderReference ? c.destructive : c.border,
                    color: c.foreground,
                    textAlign: d.textAlign,
                    writingDirection: 'ltr',
                  },
                ]}
                testID="contact-input-order-reference"
              />
              {renderFieldError(fieldErrors.orderReference)}
            </View>

            {/* Subject */}
            <View style={{ gap: 6 }}>
              {renderFieldLabel(d.t('موضوع الرسالة', 'Message subject'), true)}
              <TextInput
                value={subject}
                onChangeText={(value) => {
                  setSubject(value);
                  clearFieldError('subject');
                }}
                placeholder={d.t('اكتب عنواناً موجزاً للرسالة', 'Write a concise subject')}
                placeholderTextColor={c.mutedForeground}
                maxLength={120}
                editable={!submitMutation.isPending}
                style={[
                  s.input,
                  {
                    backgroundColor: c.card,
                    borderColor: fieldErrors.subject ? c.destructive : c.border,
                    color: c.foreground,
                    textAlign: d.textAlign,
                    writingDirection: d.writingDirection,
                  },
                ]}
                testID="contact-input-subject"
              />
              {renderFieldError(fieldErrors.subject)}
            </View>

            {/* Message Details */}
            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: d.row, alignItems: 'center', justifyContent: 'space-between' }}>
                {renderFieldLabel(d.t('تفاصيل الرسالة', 'Message details'), true)}
                <Text style={[st.counter, { color: c.mutedForeground }]}>
                  {message.trim().length}/3000
                </Text>
              </View>
              <TextInput
                value={message}
                onChangeText={(value) => {
                  setMessage(value);
                  clearFieldError('message');
                }}
                placeholder={d.t('اشرح استفسارك أو مشكلتك بالتفصيل...', 'Explain your inquiry or issue in detail...')}
                placeholderTextColor={c.mutedForeground}
                multiline
                numberOfLines={5}
                textAlignVertical="top"
                maxLength={3000}
                editable={!submitMutation.isPending}
                style={[
                  s.input,
                  st.multilineInput,
                  {
                    backgroundColor: c.card,
                    borderColor: fieldErrors.message ? c.destructive : c.border,
                    color: c.foreground,
                    textAlign: d.textAlign,
                    writingDirection: d.writingDirection,
                  },
                ]}
                testID="contact-input-message"
              />
              <Text
                style={[
                  s.hint,
                  { color: c.mutedForeground, textAlign: d.textAlign, writingDirection: d.writingDirection },
                ]}
              >
                {d.t(
                  'لا تشارك كلمات المرور أو بيانات بطاقات الدفع داخل الرسالة.',
                  'Do not share passwords or payment card details in your message.',
                )}
              </Text>
              {renderFieldError(fieldErrors.message)}
            </View>

            {submitError ? <Notice locale={locale} tone="error" text={submitError} /> : null}

            <Button
              label={submitMutation.isPending ? d.t('جارٍ الإرسال...', 'Sending...') : d.t('إرسال الرسالة', 'Send message')}
              loading={submitMutation.isPending}
              disabled={submitMutation.isPending}
              onPress={() => void handleSubmit()}
              testID="contact-submit"
            />
          </View>
        )}
      </Card>

      {/* Inquiry Type Selection Modal */}
      <Modal
        visible={pickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerOpen(false)}
      >
        <Pressable
          style={st.modalBackdrop}
          onPress={() => setPickerOpen(false)}
          testID="contact-inquiry-modal-backdrop"
        >
          <Pressable
            style={[st.modalSheet, { backgroundColor: c.card, borderColor: c.border }]}
            onPress={() => {}}
          >
            <View style={[st.modalHeader, { borderBottomColor: c.border, flexDirection: d.row }]}>
              <Text
                style={[
                  st.modalTitle,
                  { color: c.foreground, textAlign: d.textAlign, writingDirection: d.writingDirection },
                ]}
              >
                {d.t('اختر نوع الاستفسار', 'Select inquiry type')}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={d.t('إغلاق', 'Close')}
                hitSlop={8}
                onPress={() => setPickerOpen(false)}
                testID="contact-inquiry-modal-close"
              >
                <MaterialCommunityIcons name="close" size={20} color={c.foreground} />
              </Pressable>
            </View>
            <ScrollView style={{ maxHeight: 360 }} showsVerticalScrollIndicator={false}>
              {INQUIRY_OPTIONS.map((option, index) => {
                const selected = option.value === inquiryType;
                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      setInquiryType(option.value);
                      clearFieldError('inquiryType');
                      setPickerOpen(false);
                    }}
                    testID={`contact-inquiry-option-${option.value}`}
                    style={[
                      st.optionRow,
                      {
                        flexDirection: d.row,
                        borderBottomColor: c.border,
                        borderBottomWidth: index === INQUIRY_OPTIONS.length - 1 ? 0 : StyleSheet.hairlineWidth,
                        backgroundColor: selected ? c.secondary : 'transparent',
                      },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={selected ? 'radiobox-marked' : 'radiobox-blank'}
                      size={20}
                      color={selected ? c.primary : c.mutedForeground}
                    />
                    <Text
                      style={[
                        st.optionLabel,
                        { color: c.foreground, textAlign: d.textAlign, writingDirection: d.writingDirection },
                      ]}
                    >
                      {d.isArabic ? option.ar : option.en}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const st = StyleSheet.create({
  welcomeBanner: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    alignItems: 'center',
    gap: 14,
  },
  welcomeIconBadge: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  welcomeText: {
    flex: 1,
    fontFamily: 'Cairo_500Medium',
    fontSize: 13.5,
    lineHeight: 22,
  },
  sectionHeading: {
    fontFamily: 'Cairo_700Bold',
    fontSize: 15,
    paddingHorizontal: 4,
  },
  channelCard: {
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingVertical: 15,
    alignItems: 'center',
    gap: 14,
  },
  channelBadge: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  channelTitle: {
    fontFamily: 'Cairo_700Bold',
    fontSize: 15,
  },
  channelSubtitle: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 12,
    lineHeight: 19,
  },
  unconfiguredPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  unconfiguredText: {
    fontFamily: 'Cairo_600SemiBold',
    fontSize: 10,
  },
  formCard: {
    padding: 18,
    gap: 14,
  },
  formTitle: {
    fontFamily: 'Cairo_700Bold',
    fontSize: 16,
  },
  pickerTrigger: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  pickerValue: {
    flex: 1,
    fontFamily: 'Cairo_400Regular',
    fontSize: 14,
  },
  multilineInput: {
    minHeight: 118,
    paddingTop: 12,
    paddingBottom: 12,
  },
  counter: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 11,
  },
  errorText: {
    fontFamily: 'Cairo_500Medium',
    fontSize: 12,
    lineHeight: 18,
  },
  successBox: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    alignItems: 'center',
    gap: 6,
  },
  successTitle: {
    fontFamily: 'Cairo_700Bold',
    fontSize: 16,
    textAlign: 'center',
  },
  successRefLabel: {
    fontFamily: 'Cairo_500Medium',
    fontSize: 12,
    textAlign: 'center',
  },
  successRef: {
    fontFamily: 'Cairo_700Bold',
    fontSize: 17,
    letterSpacing: 0.6,
    writingDirection: 'ltr',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 14, 9, 0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalSheet: {
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
  },
  modalHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalTitle: {
    flex: 1,
    fontFamily: 'ElMessiri_700Bold',
    fontSize: 15,
  },
  optionRow: {
    minHeight: 52,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 12,
  },
  optionLabel: {
    flex: 1,
    fontFamily: 'Cairo_500Medium',
    fontSize: 14,
  },
});
