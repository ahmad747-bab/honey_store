import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  SYRIAN_CITIES,
  getGetAccountQueryKey,
  getGetCurrentUserQueryKey,
  useUpdateAccount,
  type AccountData,
  type AccountUpdate,
  type AddressCityCode,
} from '@workspace/api-client-react';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { Button, Card, Field, Notice, useDir, type Locale } from './shared';

type FieldErrors = Partial<Record<'fullName' | 'phone' | 'password' | 'city', string>>;

function safeServerMessage(error: unknown, fallback: string) {
  if (!error || typeof error !== 'object' || !('data' in error)) return fallback;
  const data = (error as { data?: unknown }).data;
  if (!data || typeof data !== 'object' || !('message' in data)) return fallback;
  const message = (data as { message?: unknown }).message;
  if (typeof message !== 'string') return fallback;
  const safe = message.replace(/[<>]/g, '').trim().slice(0, 180);
  return safe || fallback;
}

function serverField(error: unknown): 'phone' | 'password' | null {
  if (!error || typeof error !== 'object' || !('data' in error)) return null;
  const data = (error as { data?: unknown }).data;
  if (!data || typeof data !== 'object') return null;
  const field = 'field' in data && typeof data.field === 'string' ? data.field.toLowerCase() : '';
  const code = 'code' in data && typeof data.code === 'string' ? data.code.toLowerCase() : '';
  if (['phone', 'phone_number', 'phonenumber'].includes(field) || (!field && code.includes('phone'))) return 'phone';
  if (['currentpassword', 'current_password', 'password'].includes(field) || (!field && code.includes('password'))) return 'password';
  return null;
}

export function PersonalView({
  locale, account, onBack,
}: { locale: Locale; account: AccountData; onBack: () => void }) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  const qc = useQueryClient();
  const update = useUpdateAccount();
  const u = account.user;
  const initialCity = () => SYRIAN_CITIES.find((x) => x.code === u.city || x.en === u.city || x.ar === u.city)?.code ?? null;
  const [fullName, setFullName] = useState(u.fullName);
  const [phone, setPhone] = useState(u.phone);
  const [password, setPassword] = useState('');
  const [city, setCity] = useState<AddressCityCode | null>(initialCity());
  const [showCities, setShowCities] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const initFor = useRef(u.id);
  const submitting = useRef(false);
  const phoneChanged = phone.trim() !== u.phone;

  useEffect(() => {
    if (initFor.current !== u.id) {
      initFor.current = u.id;
      setFullName(u.fullName);
      setPhone(u.phone);
      setPassword('');
      setCity(initialCity());
      setErrors({});
      setFormError(null);
      setSaved(false);
    }
  }, [u.id]);

  const t = d.t;
  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    const cleanName = fullName.trim();
    const cleanPhone = phone.trim();
    if (cleanName.length < 2) next.fullName = t('أدخل اسمًا لا يقل عن حرفين.', 'Enter a name of at least two characters.');
    else if (cleanName.length > 160) next.fullName = t('الاسم طويل جدًا.', 'Name must be 160 characters or fewer.');
    if (phoneChanged) {
      if (!/^[+0-9\s()-]{8,24}$/.test(cleanPhone)) next.phone = t('أدخل رقم هاتف صالحًا.', 'Enter a valid phone number.');
      else if (!password.trim()) next.password = t('أدخل كلمة المرور الحالية لتغيير الرقم.', 'Enter your current password to change your number.');
    }
    return next;
  };

  const save = async () => {
    if (submitting.current || update.isPending) return;
    setSaved(false);
    setFormError(null);
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    const data: AccountUpdate = {};
    if (fullName.trim() !== u.fullName) data.fullName = fullName.trim();
    if (phoneChanged) {
      data.phone = phone.trim();
      data.currentPassword = password;
    }
    const currentCity = initialCity();
    if (city && city !== currentCity) data.city = city;
    if (!Object.keys(data).length) {
      setFormError(t('لا توجد تغييرات للحفظ.', 'There are no changes to save.'));
      return;
    }
    submitting.current = true;
    try {
      const next = await update.mutateAsync({ data });
      qc.setQueryData(getGetAccountQueryKey(), next);
      void qc.invalidateQueries({ queryKey: getGetCurrentUserQueryKey() });
      setFullName(next.user.fullName);
      setPhone(next.user.phone);
      setCity(SYRIAN_CITIES.find((x) => x.code === next.user.city || x.en === next.user.city || x.ar === next.user.city)?.code ?? null);
      setPassword('');
      setErrors({});
      setSaved(true);
    } catch (error) {
      const field = serverField(error);
      const fallback = field === 'phone'
        ? t('تعذر تحديث رقم الهاتف. تحقق من الرقم وحاول مجددًا.', 'Could not update the phone number. Check it and try again.')
        : field === 'password'
          ? t('تعذر التحقق من كلمة المرور الحالية.', 'Could not verify the current password.')
          : t('تعذر حفظ التغييرات. تحقق من البيانات وحاول مجددًا.', 'Could not save changes. Check your details and try again.');
      const message = safeServerMessage(error, fallback);
      if (field) {
        setErrors((previous) => ({ ...previous, [field]: message }));
        setFormError(null);
      } else {
        setFormError(message);
      }
    } finally {
      submitting.current = false;
    }
  };

  const cityName = city
    ? (() => {
      const item = SYRIAN_CITIES.find((x) => x.code === city);
      return item ? (d.isArabic ? item.ar : item.en) : '';
    })()
    : (u.city || t('اختر المدينة', 'Choose a city'));

  const clearFieldError = (field: keyof FieldErrors) => {
    setErrors((previous) => ({ ...previous, [field]: undefined }));
    setFormError(null);
    setSaved(false);
  };

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { flexDirection: d.row, borderBottomColor: c.border }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('رجوع', 'Back')}
          onPress={onBack}
          hitSlop={10}
          testID="account-back"
          style={[styles.back, { borderColor: c.border, backgroundColor: c.card }]}
        >
          <MaterialCommunityIcons name={d.isArabic ? 'arrow-right' : 'arrow-left'} size={19} color={c.foreground} />
        </Pressable>
        <Text accessibilityRole="header" style={[styles.title, { color: c.foreground, writingDirection: d.writingDirection }]}>
          {t('تعديل الملف الشخصي', 'Edit profile')}
        </Text>
        <View style={styles.backSpacer} />
      </View>

      <View style={styles.avatarBlock}>
        <View
          accessible
          accessibilityLabel={t('تعديل الصورة غير متاح حاليًا', 'Photo editing is currently unavailable')}
          style={[styles.avatar, { backgroundColor: c.secondary, borderColor: c.primary }]}
          testID="personal-avatar-placeholder"
        >
          <MaterialCommunityIcons name="account-outline" size={42} color={c.foreground} />
          <View style={[styles.cameraBadge, { backgroundColor: c.foreground, borderColor: c.background }]}>
            <MaterialCommunityIcons name="camera-outline" size={15} color={c.card} />
          </View>
        </View>
        <Text style={[styles.photoCaption, { color: c.mutedForeground, writingDirection: d.writingDirection }]}>
          {t('تعديل الصورة الشخصية غير متاح حاليًا', 'Profile photo editing is unavailable')}
        </Text>
      </View>

      <Card style={styles.formCard}>
        <View style={styles.field}>
          <Field
            locale={locale}
            label={t('الاسم الكامل', 'Full name')}
            value={fullName}
            onChangeText={(value) => { setFullName(value); clearFieldError('fullName'); }}
            maxLength={160}
            accessibilityLabel={t('الاسم الكامل', 'Full name')}
            testID="personal-name"
          />
          {errors.fullName ? <Text accessibilityRole="alert" style={[styles.fieldError, { color: c.destructive, textAlign: d.textAlign }]}>{errors.fullName}</Text> : null}
        </View>
        <View style={styles.field}>
          <Field
            locale={locale}
            label={t('البريد الإلكتروني', 'Email')}
            value={u.email}
            editable={false}
            accessibilityLabel={t('البريد الإلكتروني، للقراءة فقط', 'Email, read only')}
            hint={t('لا يمكن تغيير البريد الإلكتروني من هنا.', 'Email cannot be changed here.')}
            trailingIcon="email-outline"
            testID="personal-email"
          />
        </View>
        <View style={styles.field}>
          <Field
            locale={locale}
            label={t('رقم الهاتف', 'Phone number')}
            value={phone}
            onChangeText={(value) => {
              setPhone(value);
              setErrors((previous) => ({ ...previous, phone: undefined, password: undefined }));
              setFormError(null);
              setSaved(false);
            }}
            keyboardType="phone-pad"
            maxLength={24}
            accessibilityLabel={t('رقم الهاتف', 'Phone number')}
            trailingIcon="cellphone"
            testID="personal-phone"
          />
          {errors.phone ? <Text accessibilityRole="alert" style={[styles.fieldError, { color: c.destructive, textAlign: d.textAlign }]}>{errors.phone}</Text> : null}
          {phoneChanged ? (
            <View style={styles.passwordField}>
              <Notice locale={locale} text={t('سيصبح الرقم الجديد غير موثّق بعد الحفظ.', 'The new number will be unverified after saving.')} />
              <Field
                locale={locale}
                label={t('كلمة المرور الحالية', 'Current password')}
                value={password}
                onChangeText={(value) => { setPassword(value); clearFieldError('password'); }}
                secureTextEntry
                autoCapitalize="none"
                accessibilityLabel={t('كلمة المرور الحالية', 'Current password')}
                testID="personal-password"
              />
              {errors.password ? <Text accessibilityRole="alert" style={[styles.fieldError, { color: c.destructive, textAlign: d.textAlign }]}>{errors.password}</Text> : null}
            </View>
          ) : null}
        </View>
        <View style={styles.field}>
          <Text style={[styles.label, { color: c.foreground, textAlign: d.textAlign, writingDirection: d.writingDirection }]}>
            {t('المدينة (اختياري)', 'City (optional)')}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t('المدينة', 'City')}: ${cityName}`}
            accessibilityState={{ expanded: showCities }}
            onPress={() => setShowCities((visible) => !visible)}
            testID="personal-city"
            style={[styles.cityButton, { flexDirection: d.row, borderColor: errors.city ? c.destructive : c.border, backgroundColor: c.card }]}
          >
            <Text style={[styles.cityText, { color: city ? c.foreground : c.mutedForeground, textAlign: d.textAlign, writingDirection: d.writingDirection }]}>{cityName}</Text>
            <MaterialCommunityIcons name={showCities ? 'chevron-up' : 'chevron-down'} size={20} color={c.mutedForeground} />
          </Pressable>
          {showCities ? (
            <ScrollView
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              style={[styles.cityList, { borderColor: c.border, backgroundColor: c.card }]}
              testID="personal-city-options"
            >
              {SYRIAN_CITIES.map((item) => (
                <Pressable
                  key={item.code}
                  accessibilityRole="button"
                  accessibilityState={{ selected: item.code === city }}
                  onPress={() => { setCity(item.code); setShowCities(false); clearFieldError('city'); }}
                  testID={`personal-city-${item.code}`}
                  style={({ pressed }) => [styles.cityOption, { flexDirection: d.row, backgroundColor: item.code === city ? c.secondary : pressed ? c.muted : c.card }]}
                >
                  <Text style={[styles.cityText, { color: c.foreground, textAlign: d.textAlign, writingDirection: d.writingDirection }]}>{d.isArabic ? item.ar : item.en}</Text>
                  {item.code === city ? <MaterialCommunityIcons name="check" size={18} color={c.primary} /> : null}
                </Pressable>
              ))}
            </ScrollView>
          ) : null}
        </View>
        {formError ? <Notice locale={locale} tone="error" text={formError} /> : null}
        {saved ? <Notice locale={locale} tone="success" text={t('تم حفظ التغييرات.', 'Changes saved.')} /> : null}
      </Card>

      <View style={styles.actions}>
        <Button
          label={t('حفظ التغييرات', 'Save changes')}
          onPress={save}
          loading={update.isPending}
          disabled={update.isPending}
          testID="personal-save"
        />
        <Button
          label={t('إلغاء', 'Cancel')}
          onPress={onBack}
          disabled={update.isPending}
          variant="outline"
          testID="personal-cancel"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flexGrow: 1 },
  header: { minHeight: 48, alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth, paddingBottom: 12 },
  back: { width: 38, height: 38, borderRadius: 19, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  backSpacer: { width: 38, height: 38 },
  title: { flex: 1, textAlign: 'center', fontFamily: 'ElMessiri_700Bold', fontSize: 19 },
  avatarBlock: { alignItems: 'center', paddingTop: 24, paddingBottom: 18, gap: 7 },
  avatar: { width: 92, height: 92, borderRadius: 46, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  cameraBadge: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, position: 'absolute', bottom: -3, left: -3, alignItems: 'center', justifyContent: 'center' },
  photoCaption: { fontFamily: 'Cairo_400Regular', fontSize: 11, textAlign: 'center' },
  formCard: { padding: 18, gap: 17, overflow: 'visible' },
  field: { gap: 5 },
  label: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  fieldError: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 16, marginTop: 1 },
  passwordField: { gap: 12, marginTop: 10 },
  cityButton: { minHeight: 48, borderWidth: StyleSheet.hairlineWidth, borderRadius: 13, paddingHorizontal: 13, alignItems: 'center', justifyContent: 'space-between' },
  cityText: { flex: 1, fontFamily: 'Cairo_400Regular', fontSize: 14 },
  cityList: { maxHeight: 200, borderWidth: StyleSheet.hairlineWidth, borderRadius: 13, overflow: 'hidden' },
  cityOption: { minHeight: 42, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'space-between' },
  actions: { marginTop: 'auto', paddingTop: 24, gap: 10, paddingBottom: 8 },
});
