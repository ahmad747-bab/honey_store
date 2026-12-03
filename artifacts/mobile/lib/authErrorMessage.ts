type ApiErrorShape = {
  data?: unknown;
  message?: string;
};

const translations: Record<string, { ar: string; en: string }> = {
  INVALID_CREDENTIALS: {
    ar: 'بيانات الدخول غير صحيحة.',
    en: 'The email, phone number, or password is incorrect.',
  },
  ACCOUNT_PENDING_VERIFICATION: {
    ar: 'تحقق من رقم الجوال قبل تسجيل الدخول.',
    en: 'Verify your phone number before signing in.',
  },
  ACCOUNT_SUSPENDED: {
    ar: 'هذا الحساب غير متاح حاليًا.',
    en: 'This account is currently unavailable.',
  },
  EMAIL_ALREADY_REGISTERED: {
    ar: 'هذا البريد الإلكتروني مسجل مسبقًا.',
    en: 'This email address is already registered.',
  },
  PHONE_ALREADY_REGISTERED: {
    ar: 'رقم الجوال مسجل مسبقًا.',
    en: 'This phone number is already registered.',
  },
  EMAIL_OR_PHONE_ALREADY_REGISTERED: {
    ar: 'البريد الإلكتروني أو رقم الجوال مسجل مسبقًا.',
    en: 'This email address or phone number is already registered.',
  },
  INVALID_VERIFICATION_CODE: {
    ar: 'رمز التحقق غير صحيح.',
    en: 'The verification code is incorrect.',
  },
  VERIFICATION_CODE_EXPIRED: {
    ar: 'انتهت صلاحية الرمز. اطلب رمزًا جديدًا.',
    en: 'The code has expired. Request a new one.',
  },
  VERIFICATION_ATTEMPTS_EXCEEDED: {
    ar: 'تجاوزت عدد المحاولات. اطلب رمزًا جديدًا.',
    en: 'Too many attempts. Request a new code.',
  },
  RESET_TOKEN_EXPIRED: {
    ar: 'انتهت صلاحية رابط إعادة التعيين. ابدأ من جديد.',
    en: 'The reset token expired. Start the recovery process again.',
  },
  RATE_LIMITED: {
    ar: 'محاولات كثيرة. انتظر قليلًا ثم حاول مجددًا.',
    en: 'Too many attempts. Wait a little and try again.',
  },
  VERIFICATION_DELIVERY_NOT_CONFIGURED: {
    ar: 'لم يتم إعداد إرسال الرسائل لهذا النظام بعد.',
    en: 'Message delivery is not configured for this environment.',
  },
  VERIFICATION_DELIVERY_MISCONFIGURED: {
    ar: 'إعدادات إرسال الرسائل غير مكتملة.',
    en: 'Message delivery is not configured correctly.',
  },
  VERIFICATION_DELIVERY_FAILED: {
    ar: 'تعذر إرسال الرمز. حاول مجددًا لاحقًا.',
    en: 'The code could not be sent. Try again later.',
  },
  INVALID_CONTACT: {
    ar: 'أدخل بريدًا إلكترونيًا أو رقم جوال صحيحًا.',
    en: 'Enter a valid email address or phone number.',
  },
};

export function getAuthErrorMessage(
  error: unknown,
  isArabic: boolean,
  fallback: string,
): string {
  const value = error as ApiErrorShape;
  const data =
    value?.data && typeof value.data === 'object'
      ? (value.data as { code?: string; message?: string })
      : undefined;
  const localized = data?.code ? translations[data.code] : undefined;
  if (localized) return isArabic ? localized.ar : localized.en;
  if (!isArabic && data?.message) return data.message;
  return fallback;
}
