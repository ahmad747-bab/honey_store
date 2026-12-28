type ApiErrorShape = {
  data?: unknown;
  message?: string;
  name?: string;
  status?: number;
};

const translations: Record<string, { ar: string; en: string }> = {
  UNAUTHENTICATED: {
    ar: 'انتهت صلاحية الجلسة. سجّل الدخول مجددًا.',
    en: 'Your session is no longer valid. Sign in again.',
  },
  FORBIDDEN: {
    ar: 'لا تملك صلاحية تنفيذ هذا الإجراء.',
    en: 'You do not have permission to complete this action.',
  },
  ENDPOINT_NOT_FOUND: {
    ar: 'تعذر العثور على خدمة التسجيل. تحقق من إعداد التطبيق.',
    en: 'The registration service could not be found. Check the app configuration.',
  },
  DATABASE_ERROR: {
    ar: 'تعذر حفظ الحساب في قاعدة البيانات. حاول مجددًا لاحقًا.',
    en: 'The account could not be saved to the database. Try again later.',
  },
  REQUEST_TIMEOUT: {
    ar: 'انتهت مهلة الاتصال بالخادم. حاول مجددًا.',
    en: 'The server request timed out. Try again.',
  },
  INVALID_RESPONSE: {
    ar: 'أعاد الخادم استجابة غير متوقعة. حاول مجددًا لاحقًا.',
    en: 'The server returned an unexpected response. Try again later.',
  },
  INVALID_JSON: {
    ar: 'تعذر قراءة بيانات الطلب. حدّث التطبيق وحاول مجددًا.',
    en: 'The request data could not be read. Refresh the app and try again.',
  },
  INVALID_CREDENTIALS: {
    ar: 'بيانات الدخول غير صحيحة.',
    en: 'The email, phone number, or password is incorrect.',
  },
  ACCOUNT_PENDING_VERIFICATION: {
    ar: 'تحقق من بريدك الإلكتروني أو رقم جوالك قبل تسجيل الدخول.',
    en: 'Verify your email address or phone number before signing in.',
  },
  ACCOUNT_SUSPENDED: {
    ar: 'هذا الحساب غير متاح حاليًا.',
    en: 'This account is currently unavailable.',
  },
  EMAIL_ALREADY_REGISTERED: {
    ar: 'هذا البريد الإلكتروني مستخدم بالفعل، جرّب تسجيل الدخول أو استخدم بريدًا آخر.',
    en: 'This email address is already in use. Try signing in or use another email.',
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
  EMAIL_SENDER_NOT_CONFIGURED: {
    ar: 'استعادة كلمة المرور من هنا غير متاحة حالياً. راسلنا على واتساب لنساعدك.',
    en: 'Password reset is not available here right now. Message us on WhatsApp and we will help you.',
  },
  VERIFICATION_DELIVERY_MISCONFIGURED: {
    ar: 'إعدادات إرسال الرسائل غير مكتملة.',
    en: 'Message delivery is not configured correctly.',
  },
  VERIFICATION_DELIVERY_FAILED: {
    ar: 'تعذر إرسال الرمز. حاول مجددًا لاحقًا.',
    en: 'The code could not be sent. Try again later.',
  },
  PROFESSIONAL_CONTACT_MISMATCH: {
    ar: 'استخدم البريد الإلكتروني ورقم الهاتف المرتبطين بحسابك.',
    en: 'Use the email address and phone number linked to your account.',
  },
  CONTACT_VERIFICATION_REQUIRED: {
    ar: 'يجب توثيق البريد الإلكتروني ورقم الهاتف قبل اعتماد الحساب.',
    en: 'Verify both the email address and phone number before account approval.',
  },
  INVALID_CONTACT: {
    ar: 'أدخل بريدًا إلكترونيًا أو رقم جوال صحيحًا.',
    en: 'Enter a valid email address or phone number.',
  },
  INVALID_PHONE: {
    ar: 'أدخل رقم جوال صحيحًا.',
    en: 'Enter a valid phone number.',
  },
  INVALID_EMAIL: {
    ar: 'أدخل بريدًا إلكترونيًا صحيحًا.',
    en: 'Enter a valid email address.',
  },
  INVALID_FULL_NAME: {
    ar: 'أدخل الاسم الكامل بشكل صحيح.',
    en: 'Enter a valid full name.',
  },
  INVALID_CITY: {
    ar: 'اختر مدينة صحيحة.',
    en: 'Select a valid city.',
  },
  INVALID_PASSWORD: {
    ar: 'أدخل كلمة مرور غير فارغة بطول 8 أحرف على الأقل.',
    en: 'Enter a non-empty password with at least 8 characters.',
  },
  INTERNAL_ERROR: {
    ar: 'حدث خطأ في الخادم أثناء إنشاء الحساب. حاول مجددًا لاحقًا.',
    en: 'The server encountered an error while creating the account. Try again later.',
  },
  VALIDATION_ERROR: {
    ar: 'تحقق من بيانات التسجيل المطلوبة وحاول مجددًا.',
    en: 'Check the required registration details and try again.',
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
  const rawMessage = value?.message?.toLowerCase() ?? '';
  if (
    value?.name === 'ResponseParseError' ||
    rawMessage.includes('failed to parse response') ||
    rawMessage.includes('invalid json')
  ) {
    return isArabic
      ? translations.INVALID_RESPONSE.ar
      : translations.INVALID_RESPONSE.en;
  }
  if (
    value?.name === 'AbortError' ||
    rawMessage.includes('timeout') ||
    rawMessage.includes('timed out')
  ) {
    return isArabic
      ? translations.REQUEST_TIMEOUT.ar
      : translations.REQUEST_TIMEOUT.en;
  }
  if (
    rawMessage.includes('network request failed') ||
    rawMessage.includes('failed to fetch') ||
    rawMessage.includes('networkerror') ||
    rawMessage.includes('timeout')
  ) {
    return isArabic
      ? 'تعذر الاتصال بالخادم، يرجى المحاولة مرة أخرى.'
      : 'Could not connect to the server. Please try again.';
  }

  const status = value?.status;
  if (status === 401) {
    return isArabic
      ? translations.UNAUTHENTICATED.ar
      : translations.UNAUTHENTICATED.en;
  }
  if (status === 403) {
    return isArabic ? translations.FORBIDDEN.ar : translations.FORBIDDEN.en;
  }
  if (status === 404) {
    return isArabic
      ? translations.ENDPOINT_NOT_FOUND.ar
      : translations.ENDPOINT_NOT_FOUND.en;
  }
  if (status === 409) {
    return isArabic
      ? 'يوجد تعارض في بيانات التسجيل. تحقق من البريد أو رقم الجوال.'
      : 'The registration details conflict with an existing account. Check the email or phone number.';
  }
  if (status === 400 || status === 422) {
    return isArabic
      ? translations.VALIDATION_ERROR.ar
      : translations.VALIDATION_ERROR.en;
  }
  if (typeof status === 'number' && status >= 500) {
    return isArabic
      ? translations.INTERNAL_ERROR.ar
      : translations.INTERNAL_ERROR.en;
  }
  if (!isArabic && data?.message) return data.message;
  return fallback;
}
