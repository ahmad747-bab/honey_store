import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState, type ComponentProps } from 'react';
import { ActivityIndicator, Animated, Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { PressableScale } from '@/components/motion/PressableScale';
import { usePerkText } from '@/components/PerkScreen';
import { useColors } from '@/hooks/useColors';
import { useLoop } from '@/lib/motion';
import { enablePush, pushState, type PushState } from '@/lib/push';
import { useAuth } from '@/providers/AuthProvider';

type Icon = ComponentProps<typeof MaterialCommunityIcons>['name'];

/**
 * Asks to send news while the app is closed. `reason` says what the person gets here.
 * With `always` it also shows when nothing can be done, so the settings page explains why.
 */
export function PushCard({ reason, onDark = false, always = false }: { reason: string; onDark?: boolean; always?: boolean }) {
  const colors = useColors();
  const { t, locale, row, align, edge, writing } = usePerkText();
  const { accessToken } = useAuth();
  const ring = useLoop(180, { yoyo: true, pause: 1500 });
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let mounted = true;
    pushState()
      .catch((): PushState => 'unavailable')
      .then((value) => mounted && setState(value));
    return () => {
      mounted = false;
    };
  }, []);

  if (state === null || (!always && (state === 'on' || state === 'unavailable' || state === 'blocked'))) return null;

  const enable = async () => {
    if (!accessToken) {
      router.push({ pathname: '/login', params: { lang: locale } });
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      setState(await enablePush(locale));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const text = onDark ? '#ffefcc' : colors.foreground;
  const soft = onDark ? '#e8cfa3' : colors.mutedForeground;
  const steps: Array<{ icon: Icon; text: string }> = [
    { icon: 'export-variant', text: t('اضغط زر المشاركة تحت بمتصفح Safari', 'Tap Share at the bottom of Safari') },
    { icon: 'plus-box-outline', text: t('اختار «إضافة إلى الشاشة الرئيسية»', 'Choose “Add to Home Screen”') },
    { icon: 'bell-ring-outline', text: t('افتح التطبيق من الأيقونة وفعّل الإشعارات', 'Open the app from its icon and turn notifications on') },
  ];
  const body = {
    off: reason,
    on: t('منخبرك أول بأول حتى والتطبيق مسكّر.', 'We keep you posted even while the app is closed.'),
    blocked: t('الإشعارات مسكّرة من إعدادات الموبايل. افتحها من هونيك وارجع لهون.', 'Notifications are switched off in the phone’s settings. Turn them on there, then come back.'),
    'needs-install': t('عالآيفون بتشتغل بعد ما تضيف التطبيق للشاشة الرئيسية:', 'On iPhone they work once the app is on your Home Screen:'),
    unavailable: t('هالنسخة ما بتستقبل إشعارات وهي مسكّرة. بتوصلك وإنت فاتح التطبيق.', 'This version cannot receive them while closed. You still see them while the app is open.'),
  }[state];

  return (
    <View
      style={[
        styles.card,
        onDark ? styles.dark : { backgroundColor: colors.card, borderColor: colors.border },
      ]}
      testID={`push-card-${state}`}
    >
      <View style={{ flexDirection: row, alignItems: 'center', gap: 13 }}>
        <Animated.View
          style={[
            styles.icon,
            { backgroundColor: state === 'on' ? colors.success : '#f9b021' },
            state === 'off'
              ? { transform: [{ rotate: ring.interpolate({ inputRange: [0, 1], outputRange: ['-9deg', '13deg'] }) }] }
              : null,
          ]}
        >
          <MaterialCommunityIcons
            color={state === 'on' ? colors.successForeground : '#3a1a06'}
            name={state === 'on' ? 'bell-check' : state === 'off' || state === 'needs-install' ? 'bell-ring' : 'bell-off-outline'}
            size={23}
          />
        </Animated.View>
        <View style={{ flex: 1, alignItems: edge }}>
          <Text style={[styles.title, { color: onDark ? '#ffd361' : text }]}>
            {state === 'on' ? t('الإشعارات شغّالة', 'Notifications are on') : t('إشعارات والتطبيق مسكّر', 'News while the app is closed')}
          </Text>
          <Text style={[styles.body, { color: soft, textAlign: align, writingDirection: writing }]}>{body}</Text>
        </View>
      </View>

      {state === 'needs-install'
        ? steps.map((step, i) => (
            <View key={step.icon} style={{ flexDirection: row, alignItems: 'center', gap: 10 }}>
              <Text style={styles.number}>{i + 1}</Text>
              <Text style={[styles.step, { color: text, textAlign: align, writingDirection: writing }]}>{step.text}</Text>
              <MaterialCommunityIcons color={onDark ? '#ffd361' : colors.link} name={step.icon} size={22} />
            </View>
          ))
        : null}

      {state === 'off' ? (
        <PressableScale accessibilityRole="button" disabled={busy} onPress={() => void enable()} style={styles.button} testID="push-enable">
          {busy ? <ActivityIndicator color="#3a1a06" /> : <Text style={styles.buttonText}>{t('فعّل الإشعارات', 'Turn on notifications')}</Text>}
        </PressableScale>
      ) : null}
      {state === 'blocked' && Platform.OS !== 'web' ? (
        <PressableScale accessibilityRole="button" onPress={() => void Linking.openSettings()} style={styles.button} testID="push-settings">
          <Text style={styles.buttonText}>{t('افتح إعدادات الموبايل', 'Open phone settings')}</Text>
        </PressableScale>
      ) : null}
      {failed ? (
        <Text accessibilityRole="alert" style={[styles.body, { color: onDark ? '#ffb59f' : colors.destructive, textAlign: align, writingDirection: writing }]}>
          {t('ما قدرنا نفعّلها هلأ. تأكد من الإنترنت وجرّب مرة ثانية.', 'We could not turn them on. Check your connection and try again.')}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, padding: 15, gap: 13 },
  dark: { backgroundColor: 'rgba(58,26,6,0.72)', borderColor: 'rgba(255,211,97,0.28)' },
  icon: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: 'Cairo_700Bold', fontSize: 14, lineHeight: 24 },
  body: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 21 },
  number: { width: 24, height: 24, borderRadius: 12, overflow: 'hidden', backgroundColor: '#f9b021', color: '#3a1a06', textAlign: 'center', fontFamily: 'Cairo_700Bold', fontSize: 12, lineHeight: 24 },
  step: { flex: 1, fontFamily: 'Cairo_500Medium', fontSize: 13, lineHeight: 22 },
  button: { minHeight: 46, borderRadius: 16, backgroundColor: '#f9b021', alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontFamily: 'Cairo_700Bold', fontSize: 14, lineHeight: 24, color: '#3a1a06' },
});
