import { useEffect, useState } from 'react';
import { Switch, Text, View } from 'react-native';
import { BiometricIcon } from '@/components/BiometricLock';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { biometricKind, disableQuickLogin, enableQuickLogin, quickLoginEnabled, type BiometricKind } from '@/lib/quickLogin';
import { Card, Notice, errorMessage, s, useDir, type Locale } from './shared';

/** Settings switch for fingerprint or face sign-in. Hidden on phones that have neither. */
export function QuickLoginSetting({ locale }: { locale: Locale }) {
  const c = useOnboardingColors();
  const d = useDir(locale);
  const [kind, setKind] = useState<BiometricKind | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    void Promise.all([biometricKind(), quickLoginEnabled()])
      .then(([found, on]) => {
        if (!mounted) return;
        setKind(found);
        setEnabled(on);
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, []);

  if (!kind) return null;

  const toggle = async (value: boolean) => {
    setBusy(true);
    setError(null);
    try {
      if (value) setEnabled(await enableQuickLogin(locale));
      else {
        await disableQuickLogin();
        setEnabled(false);
      }
    } catch (e) {
      setError(errorMessage(e, d.t('ما قدرنا نغيّرها هلأ. جرّب مرة ثانية.', 'Could not change this now. Please try again.')));
    } finally {
      setBusy(false);
    }
  };
  const label = kind === 'face' ? d.t('الدخول بالوجه', 'Face sign-in') : d.t('الدخول بالبصمة', 'Fingerprint sign-in');

  return (
    <View style={{ gap: 8 }}>
      <Card>
        <View style={{ flexDirection: d.row, alignItems: 'center', gap: 12, minHeight: 72, paddingHorizontal: 16 }}>
          <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: c.secondary, alignItems: 'center', justifyContent: 'center' }}>
            <BiometricIcon color={c.primary} kind={kind} size={24} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[s.body, { color: c.foreground, textAlign: d.textAlign, fontFamily: 'Cairo_600SemiBold' }]}>{label}</Text>
            <Text style={[s.hint, { color: c.mutedForeground, textAlign: d.textAlign, writingDirection: d.writingDirection }]}>
              {d.t('بيقفل حسابك وبيفتحه بلمسة. بصمتك بتضل بموبايلك.', 'Locks your account and opens it with a touch. Your fingerprint stays on your phone.')}
            </Text>
          </View>
          <Switch
            accessibilityLabel={label}
            accessibilityRole="switch"
            accessibilityState={{ checked: enabled, disabled: busy }}
            disabled={busy}
            onValueChange={(value) => void toggle(value)}
            testID="settings-quick-login"
            thumbColor={enabled ? c.primary : undefined}
            trackColor={{ false: c.border, true: c.accent }}
            value={enabled}
          />
        </View>
      </Card>
      {error ? <Notice locale={locale} text={error} tone="error" /> : null}
    </View>
  );
}
