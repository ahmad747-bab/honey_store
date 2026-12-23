import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { Animated, AppState, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { HoneyFlowMark } from '@/components/HoneyFlowMark';
import { PressableScale } from '@/components/motion/PressableScale';
import { usePerkText } from '@/components/PerkScreen';
import { useLoop } from '@/lib/motion';
import { biometricKind, confirmPerson, quickLoginEnabled, type BiometricKind } from '@/lib/quickLogin';
import { useAuth } from '@/providers/AuthProvider';

/** Coming back after a short look at another app does not ask again. */
const AWAY_MS = 5 * 60_000;

export function BiometricIcon({ kind, size, color }: { kind: BiometricKind; size: number; color: string }) {
  return <MaterialCommunityIcons color={color} name={kind === 'face' ? 'face-recognition' : 'fingerprint'} size={size} />;
}

function LockScreen({ kind, onUnlock, onPassword }: { kind: BiometricKind; onUnlock: () => void; onPassword: () => void }) {
  const { t, writing } = usePerkText();
  const pulse = useLoop(1300, { yoyo: true });
  return (
    <LinearGradient colors={['#5a2a0a', '#2b1405', '#120602']} style={styles.screen} testID="lock-screen">
      <View style={styles.brand}>
        <HoneyFlowMark size={92} />
        <Text style={styles.name}>{t('عسل إسراء الملكي', 'Esraa Royal Honey')}</Text>
      </View>
      <PressableScale accessibilityLabel={t('افتح التطبيق', 'Unlock')} accessibilityRole="button" onPress={onUnlock} style={styles.touch} testID="lock-unlock">
        <Animated.View
          style={[
            styles.halo,
            {
              opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0.12] }),
              transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.35] }) }],
            },
          ]}
        />
        <View style={styles.button}>
          <BiometricIcon color="#3a1a06" kind={kind} size={56} />
        </View>
      </PressableScale>
      <View style={styles.bottom}>
        <Text style={[styles.hint, { writingDirection: writing }]}>
          {kind === 'face' ? t('اضغط لتفتح بوجهك', 'Tap to unlock with your face') : t('اضغط لتفتح ببصمتك', 'Tap to unlock with your fingerprint')}
        </Text>
        <Pressable accessibilityRole="button" hitSlop={10} onPress={onPassword} testID="lock-password">
          <Text style={styles.link}>{t('ادخل بكلمة السر', 'Use the password instead')}</Text>
        </Pressable>
      </View>
    </LinearGradient>
  );
}

/** Covers the app when it opens, for people who turned fingerprint sign-in on. */
export function BiometricLock({ children }: { children: ReactNode }) {
  const { accessToken, isSessionReady, saveSession } = useAuth();
  const { locale } = usePerkText();
  // `null` until we know: nothing of the account may flash on the screen before that.
  const [locked, setLocked] = useState<boolean | null>(Platform.OS === 'web' ? false : null);
  const [kind, setKind] = useState<BiometricKind>('fingerprint');
  const leftAt = useRef<number | null>(null);
  const asking = useRef(false);

  const unlock = async () => {
    if (asking.current) return;
    asking.current = true;
    try {
      if (await confirmPerson(locale)) setLocked(false);
    } finally {
      asking.current = false;
    }
  };

  const lockIfNeeded = async () => {
    const available = accessToken && (await quickLoginEnabled()) ? await biometricKind() : null;
    // Without a sensor any more (all fingerprints removed), the password protects the next sign-in.
    if (!available) {
      setLocked(false);
      return;
    }
    setKind(available);
    setLocked(true);
    await unlock();
  };
  const onOpened = useEffectEvent(() => void lockIfNeeded().catch(() => setLocked(false)));

  useEffect(() => {
    if (Platform.OS !== 'web' && isSessionReady) onOpened();
    // Only when the app starts: a new sign-in has just proved who it is.
  }, [isSessionReady]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'background') leftAt.current = Date.now();
      if (state === 'active' && leftAt.current !== null) {
        const away = Date.now() - leftAt.current;
        leftAt.current = null;
        if (away > AWAY_MS) onOpened();
      }
    });
    return () => listener.remove();
  }, []);

  const usePassword = async () => {
    await saveSession(null);
    setLocked(false);
    router.replace({ pathname: '/login', params: { lang: locale } });
  };

  return (
    <>
      {locked === null ? <View style={styles.wait} /> : children}
      <Modal animationType="fade" onRequestClose={() => undefined} statusBarTranslucent visible={locked === true}>
        <LockScreen kind={kind} onPassword={() => void usePassword()} onUnlock={() => void unlock()} />
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  wait: { flex: 1, backgroundColor: '#2b1405' },
  screen: { flex: 1, alignItems: 'center', justifyContent: 'space-between', paddingTop: 110, paddingBottom: 70, paddingHorizontal: 24 },
  brand: { alignItems: 'center', gap: 14 },
  name: { fontFamily: 'ElMessiri_700Bold', fontSize: 25, lineHeight: 40, color: '#ffd361' },
  touch: { width: 150, height: 150, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', width: 130, height: 130, borderRadius: 65, backgroundColor: '#f9b021' },
  button: { width: 112, height: 112, borderRadius: 56, backgroundColor: '#f9b021', alignItems: 'center', justifyContent: 'center' },
  bottom: { alignItems: 'center', gap: 14 },
  hint: { fontFamily: 'Cairo_600SemiBold', fontSize: 15, lineHeight: 26, color: '#ffefcc' },
  link: { fontFamily: 'Cairo_700Bold', fontSize: 13, lineHeight: 22, color: '#ffd361' },
});
