import type { SessionResult } from '@workspace/api-client-react';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';
import { BiometricIcon } from '@/components/BiometricLock';
import { PressableScale } from '@/components/motion/PressableScale';
import { usePerkText } from '@/components/PerkScreen';
import { useColors } from '@/hooks/useColors';
import { biometricKind, quickLogin, quickLoginEnabled, type BiometricKind } from '@/lib/quickLogin';

/** "Sign in with your fingerprint", on phones where the person turned it on. */
export function QuickLoginButton({ onSession, onError }: { onSession: (result: SessionResult) => Promise<void>; onError: (error: unknown) => void }) {
  const colors = useColors();
  const { t, locale, row } = usePerkText();
  const [kind, setKind] = useState<BiometricKind | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let mounted = true;
    void quickLoginEnabled()
      .then((on) => (on ? biometricKind() : null))
      .then((found) => mounted && setKind(found))
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, []);

  if (!kind) return null;

  const enter = async () => {
    setBusy(true);
    try {
      const result = await quickLogin(locale);
      if (result) await onSession(result);
    } catch (error) {
      if ((error as { status?: number }).status === 401) setKind(null);
      onError(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <PressableScale
      accessibilityRole="button"
      disabled={busy}
      onPress={() => void enter()}
      style={[styles.button, { flexDirection: row, borderColor: colors.primary, backgroundColor: colors.secondary }]}
      testID="login-quick"
    >
      {busy ? <ActivityIndicator color={colors.link} /> : <BiometricIcon color={colors.link} kind={kind} size={26} />}
      <Text style={[styles.label, { color: colors.foreground }]}>
        {kind === 'face' ? t('ادخل بوجهك', 'Sign in with your face') : t('ادخل ببصمتك', 'Sign in with your fingerprint')}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 52, borderRadius: 16, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 12 },
  label: { fontFamily: 'Cairo_700Bold', fontSize: 14, lineHeight: 24 },
});
