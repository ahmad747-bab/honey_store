import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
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
import { accountTypeLabel } from './ProfileHome';
import { Button, Card, Field, Notice, SectionHeader, errorMessage, s, useDir, type Locale } from './shared';

const approvalLabels: Record<string, [string, string]> = {
  pending: ['قيد المراجعة', 'Under review'],
  approved: ['معتمد', 'Approved'],
  rejected: ['مرفوض', 'Rejected'],
};

export function PersonalView({ locale, account, onBack }: { locale: Locale; account: AccountData; onBack: () => void }) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  const qc = useQueryClient();
  const update = useUpdateAccount();
  const u = account.user;
  const initCity = SYRIAN_CITIES.find((x) => x.code === u.city || x.en === u.city || x.ar === u.city)?.code ?? null;
  const [fullName, setFullName] = useState(u.fullName);
  const [phone, setPhone] = useState(u.phone);
  const [password, setPassword] = useState('');
  const [city, setCity] = useState<AddressCityCode | null>(initCity);
  const [address, setAddress] = useState(account.address ?? '');
  const [showCities, setShowCities] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const initFor = useRef(u.id);

  useEffect(() => {
    if (initFor.current !== u.id) {
      initFor.current = u.id;
      setFullName(u.fullName);
      setPhone(u.phone);
    }
  }, [u.id, u.fullName, u.phone]);

  const phoneChanged = phone.trim() !== u.phone;
  const cityLabel = (code: AddressCityCode | null) => {
    const found = SYRIAN_CITIES.find((x) => x.code === code);
    return found ? (d.isArabic ? found.ar : found.en) : u.city || d.t('اختر المدينة', 'Choose a city');
  };

  const save = async () => {
    setError(null);
    setSaved(false);
    const data: AccountUpdate = {};
    if (fullName.trim() !== u.fullName) {
      if (fullName.trim().length < 2) return setError(d.t('أدخل اسمًا لا يقل عن حرفين.', 'Enter a name of at least two characters.'));
      data.fullName = fullName.trim();
    }
    if (phoneChanged) {
      if (phone.trim().length < 8) return setError(d.t('رقم الجوال غير صالح.', 'Phone number is not valid.'));
      if (!password) return setError(d.t('تغيير رقم الجوال يتطلب كلمة المرور الحالية.', 'Changing your phone requires your current password.'));
      data.phone = phone.trim();
      data.currentPassword = password;
    }
    if (city && city !== initCity) data.city = city;
    if (address.trim() !== (account.address ?? '')) data.address = address.trim() || null;
    if (Object.keys(data).length === 0) return setError(d.t('لا توجد تغييرات للحفظ.', 'There are no changes to save.'));
    try {
      const next = await update.mutateAsync({ data });
      qc.setQueryData(getGetAccountQueryKey(), next);
      void qc.invalidateQueries({ queryKey: getGetCurrentUserQueryKey() });
      setPhone(next.user.phone);
      setFullName(next.user.fullName);
      setPassword('');
      setSaved(true);
    } catch (e) {
      setError(errorMessage(e, d.t('تعذر حفظ التغييرات.', 'Could not save changes.')));
    }
  };

  return (
    <View style={{ gap: 16 }}>
      <SectionHeader locale={locale} title={d.t('بياناتي الشخصية', 'Personal details')} onBack={onBack} />
      <Card style={{ padding: 16, gap: 13 }}>
        <Field locale={locale} label={d.t('الاسم الكامل', 'Full name')} value={fullName} onChangeText={setFullName} testID="personal-name" />
        <Field locale={locale} label={d.t('البريد الإلكتروني', 'Email')} value={u.email} editable={false} hint={d.t('لا يمكن تغيير البريد من هنا.', 'Email cannot be changed here.')} testID="personal-email" />
        <Field locale={locale} label={d.t('رقم الجوال', 'Phone number')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" testID="personal-phone"
          hint={u.phoneVerified ? undefined : d.t('هذا الرقم غير موثّق.', 'This number is not verified.')} />
        {phoneChanged ? (
          <>
            <Notice locale={locale} text={d.t('سيصبح الرقم الجديد غير موثّق بعد الحفظ.', 'The new number will be marked unverified after saving.')} />
            <Field locale={locale} label={d.t('كلمة المرور الحالية', 'Current password')} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" testID="personal-password" />
          </>
        ) : null}
        <View style={{ gap: 6 }}>
          <Text style={[s.fieldLabel, { color: c.foreground, textAlign: d.textAlign }]}>{d.t('المدينة', 'City')}</Text>
          <Pressable accessibilityRole="button" onPress={() => setShowCities((v) => !v)} testID="personal-city" style={[s.input, { justifyContent: 'center', borderColor: c.border, backgroundColor: c.card }]}>
            <Text style={[s.body, { color: c.foreground, textAlign: d.textAlign }]}>{cityLabel(city)}</Text>
          </Pressable>
          {showCities ? (
            <ScrollView nestedScrollEnabled style={{ maxHeight: 200, borderWidth: 1, borderColor: c.border, borderRadius: 13 }}>
              {SYRIAN_CITIES.map((x) => (
                <Pressable key={x.code} accessibilityRole="button" testID={`personal-city-${x.code}`} onPress={() => { setCity(x.code); setShowCities(false); }} style={{ padding: 11, backgroundColor: x.code === city ? c.secondary : 'transparent' }}>
                  <Text style={[s.body, { color: c.foreground, textAlign: d.textAlign }]}>{d.isArabic ? x.ar : x.en}</Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : null}
        </View>
        <Field locale={locale} label={d.t('العنوان (اختياري)', 'Address (optional)')} value={address} onChangeText={setAddress} multiline testID="personal-address" />
        {error ? <Notice locale={locale} tone="error" text={error} /> : null}
        {saved ? <Notice locale={locale} tone="success" text={d.t('تم حفظ التغييرات.', 'Changes saved.')} /> : null}
        <Button label={d.t('حفظ التغييرات', 'Save changes')} onPress={save} loading={update.isPending} testID="personal-save" />
      </Card>
      <Card style={{ padding: 16, gap: 8 }}>
        <Text style={[s.sectionTitle, { color: c.foreground, textAlign: d.textAlign }]}>{d.t('نوع الحساب', 'Account type')}</Text>
        <Text style={[s.body, { color: c.foreground, textAlign: d.textAlign }]}>{accountTypeLabel(u.accountType, locale)}</Text>
        {u.approvalStatus ? (
          <Text style={[s.body, { color: c.mutedForeground, textAlign: d.textAlign }]}>
            {d.t('حالة الاعتماد: ', 'Approval: ')}{d.isArabic ? approvalLabels[u.approvalStatus]?.[0] : approvalLabels[u.approvalStatus]?.[1]}
          </Text>
        ) : null}
        <Text style={[s.hint, { color: c.mutedForeground, textAlign: d.textAlign }]}>{d.t('نوع الحساب والاعتماد للقراءة فقط وتديرها الإدارة.', 'Account type and approval are read-only and managed by administrators.')}</Text>
      </Card>
    </View>
  );
}
