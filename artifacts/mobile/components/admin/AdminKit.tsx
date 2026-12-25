import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, Animated, Linking, Platform, Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HoneycombBackground } from '@/components/HoneycombBackground';
import { PressableScale } from '@/components/motion/PressableScale';
import { useColors } from '@/hooks/useColors';
import { useAdminAccess } from '@/lib/admin';
import { nativeDriver } from '@/lib/motion';
import { useAppColorScheme } from '@/providers/AppPreferencesProvider';

/** Pieces shared by the admin screens. The admin section is in Arabic, like the website's dashboard. */
export type Icon = ComponentProps<typeof MaterialCommunityIcons>['name'];

const FONT = { regular: 'Cairo_400Regular', medium: 'Cairo_500Medium', semi: 'Cairo_600SemiBold', bold: 'Cairo_700Bold', title: 'ElMessiri_700Bold' } as const;

/** Keeps #61 in one piece inside an Arabic sentence. */
const isolate = (children: ReactNode) => (typeof children === 'string' ? children.replace(/#\d+/g, (tag) => `\u2066${tag}\u2069`) : children);

export function T({
  children,
  size = 13,
  weight = 'regular',
  soft = false,
  color,
  style,
  ...rest
}: Omit<TextProps, 'style'> & { size?: number; weight?: keyof typeof FONT; soft?: boolean; color?: string; style?: StyleProp<TextStyle> }) {
  const colors = useColors();
  return (
    <Text
      {...rest}
      style={[
        { fontFamily: FONT[weight], fontSize: size, lineHeight: Math.round(size * 1.7), color: color ?? (soft ? colors.mutedForeground : colors.foreground), textAlign: 'right', writingDirection: 'rtl' },
        style,
      ]}
    >
      {isolate(children)}
    </Text>
  );
}

export function Row({ children, gap = 8, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row-reverse', alignItems: 'center', gap }, style]}>{children}</View>;
}

export type Tone = 'amber' | 'blue' | 'clay' | 'teal' | 'green' | 'red' | 'plain' | 'dark';

const TONES: Record<Tone, { light: [string, string]; dark: [string, string] }> = {
  amber: { light: ['#ffe0a3', '#6d3a00'], dark: ['#5a3a0c', '#ffd98a'] },
  blue: { light: ['#dbe7fb', '#1c4584'], dark: ['#24375c', '#c9dcff'] },
  clay: { light: ['#f7dccb', '#7d3410'], dark: ['#5c2f1a', '#ffd2ba'] },
  teal: { light: ['#cdebee', '#0b525a'], dark: ['#164a50', '#bdf0f5'] },
  green: { light: ['#d9f2dc', '#1a5a2c'], dark: ['#254a35', '#c5f7d2'] },
  red: { light: ['#fbdcd3', '#8c1d12'], dark: ['#5f2119', '#ffc9be'] },
  plain: { light: ['#fff1d2', '#7a4300'], dark: ['#4a2611', '#ffefcc'] },
  dark: { light: ['#3a1a06', '#ffd98a'], dark: ['#ffd98a', '#3a1a06'] },
};

export function useTone() {
  const dark = useAppColorScheme() === 'dark';
  return (tone: Tone) => TONES[tone][dark ? 'dark' : 'light'];
}

export function Pill({ label, tone = 'plain', icon }: { label: string; tone?: Tone; icon?: Icon }) {
  const [background, color] = useTone()(tone);
  return (
    <View style={[styles.pill, { backgroundColor: background }]}>
      {icon ? <MaterialCommunityIcons color={color} name={icon} size={13} /> : null}
      <T color={color} numberOfLines={1} size={11} weight="bold">{label}</T>
    </View>
  );
}

export function Card({ children, style, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  const colors = useColors();
  return <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }, style]} testID={testID}>{children}</View>;
}

export function Button({
  label,
  onPress,
  icon,
  kind = 'gold',
  busy = false,
  disabled = false,
  style,
  testID,
}: {
  label: string;
  onPress: () => void;
  icon?: Icon;
  kind?: 'gold' | 'quiet' | 'danger';
  busy?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID: string;
}) {
  const colors = useColors();
  const color = kind === 'gold' ? '#3a1a06' : kind === 'danger' ? colors.destructive : colors.foreground;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ busy, disabled }}
      disabled={busy || disabled}
      onPress={onPress}
      style={[
        styles.button,
        kind === 'gold' ? styles.gold : { backgroundColor: colors.card, borderWidth: 1, borderColor: kind === 'danger' ? colors.destructive : colors.border },
        disabled ? { opacity: 0.5 } : null,
        style,
      ]}
      testID={testID}
    >
      {busy ? (
        <ActivityIndicator color={color} />
      ) : (
        <>
          {icon ? <MaterialCommunityIcons color={color} name={icon} size={19} /> : null}
          <T color={color} size={14} style={{ textAlign: 'center', flexShrink: 1 }} weight="bold">{label}</T>
        </>
      )}
    </PressableScale>
  );
}

/** Opens the phone, WhatsApp, the map or the mail app. */
export function LinkButton({ label, icon, url, testID }: { label: string; icon: Icon; url: string; testID: string }) {
  const colors = useColors();
  return (
    <PressableScale accessibilityRole="link" onPress={() => void Linking.openURL(url).catch(() => undefined)} style={[styles.link, { backgroundColor: colors.secondary }]} testID={testID}>
      <MaterialCommunityIcons color={colors.link} name={icon} size={17} />
      <T color={colors.secondaryForeground} numberOfLines={1} size={12} weight="semi">{label}</T>
    </PressableScale>
  );
}

export function Thumb({ uri, size = 50, icon = 'beehive-outline' }: { uri: string | null; size?: number; icon?: Icon }) {
  const colors = useColors();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 3.6, overflow: 'hidden', backgroundColor: colors.muted, alignItems: 'center', justifyContent: 'center' }}>
      {uri ? <Image contentFit="cover" source={{ uri }} style={{ width: size, height: size }} /> : <MaterialCommunityIcons color={colors.link} name={icon} size={size / 2} />}
    </View>
  );
}

/** The browser's black frame; the border shows the focus instead. */
export const NO_OUTLINE = (Platform.OS === 'web' ? { outlineStyle: 'none' } : null) as TextStyle | null;

export function Field({ label, ...input }: { label: string } & ComponentProps<typeof TextInput>) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: input.multiline ? 'auto' : 0, minWidth: 0, gap: 3 }}>
      <T size={11} soft weight="medium">{label}</T>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.mutedForeground}
        {...input}
        onBlur={() => setFocused(false)}
        onFocus={() => setFocused(true)}
        style={[
          styles.input,
          NO_OUTLINE,
          { borderColor: focused ? colors.primary : colors.input, backgroundColor: colors.background, color: colors.foreground },
          input.multiline ? { minHeight: 84, textAlignVertical: 'top', paddingTop: 10 } : { height: 46 },
          input.style,
        ]}
      />
    </View>
  );
}

/** One choice out of a few: the courier, the reason. */
export function Choices<V extends string | number>({ options, value, onChange, testID }: { options: Array<{ value: V; label: string; hint?: string }>; value: V | null; onChange: (value: V) => void; testID: string }) {
  const colors = useColors();
  return (
    <View accessibilityRole="radiogroup" style={{ gap: 7 }}>
      {options.map((option, i) => {
        const selected = option.value === value;
        return (
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            key={String(option.value)}
            onPress={() => onChange(option.value)}
            style={[styles.choice, { borderColor: selected ? colors.primary : colors.border, backgroundColor: selected ? colors.secondary : colors.card }]}
            testID={`${testID}-${i}`}
          >
            <MaterialCommunityIcons color={selected ? colors.link : colors.mutedForeground} name={selected ? 'radiobox-marked' : 'radiobox-blank'} size={20} />
            <T size={13} style={{ flex: 1 }} weight={selected ? 'bold' : 'medium'}>{option.label}</T>
            {option.hint ? <T size={11} soft>{option.hint}</T> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Rare actions and long details stay folded until needed. */
export function Fold({ title, children, danger = false, icon, testID }: { title: string; children: ReactNode; danger?: boolean; icon?: Icon; testID: string }) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  const color = danger ? colors.destructive : colors.foreground;
  return (
    <Card style={{ padding: 0 }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen((value) => !value)} style={styles.fold} testID={testID}>
        {icon ? <MaterialCommunityIcons color={color} name={icon} size={19} /> : null}
        <T color={color} size={13} style={{ flex: 1 }} weight="bold">{title}</T>
        <MaterialCommunityIcons color={color} name={open ? 'chevron-up' : 'chevron-down'} size={22} />
      </Pressable>
      {open ? <View style={{ gap: 10, paddingHorizontal: 14, paddingBottom: 14 }}>{children}</View> : null}
    </Card>
  );
}

export function Facts({ rows }: { rows: Array<[string, string | null | undefined]> }) {
  return (
    <View style={{ gap: 5 }}>
      {rows.filter(([, value]) => value).map(([label, value]) => (
        <Row key={label} style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <T size={12} soft>{label}</T>
          <T size={13} style={{ flex: 1, textAlign: 'left' }} weight="semi">{value}</T>
        </Row>
      ))}
    </View>
  );
}

/** Three figures side by side. */
export function Trio({ items }: { items: Array<{ label: string; value: string; tone?: 'good' | 'bad' }> }) {
  const colors = useColors();
  const tone = useTone();
  return (
    <Row gap={8} style={{ alignItems: 'stretch' }}>
      {items.map((item) => (
        <View key={item.label} style={[styles.trio, { backgroundColor: colors.muted }]}>
          <T size={11} soft style={{ textAlign: 'center' }}>{item.label}</T>
          <T adjustsFontSizeToFit color={item.tone ? tone(item.tone === 'good' ? 'green' : 'red')[1] : undefined} numberOfLines={1} size={16} style={{ textAlign: 'center' }} weight="bold">{item.value}</T>
        </View>
      ))}
    </Row>
  );
}

// ===== Short message after an action =====

export type Said = { id: number; text: string; bad: boolean };

export function useSaid() {
  const [said, setSaid] = useState<Said | null>(null);
  const next = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const say = useCallback((text: string, bad = false) => {
    if (timer.current) clearTimeout(timer.current);
    setSaid({ id: ++next.current, text, bad });
    timer.current = setTimeout(() => setSaid(null), bad ? 6000 : 3600);
  }, []);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  return { said, say };
}

export function Toast({ said }: { said: Said | null }) {
  const insets = useSafeAreaInsets();
  const [rise] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!said) return;
    rise.setValue(0);
    Animated.spring(rise, { toValue: 1, speed: 16, bounciness: 6, useNativeDriver: nativeDriver }).start();
  }, [rise, said]);
  if (!said) return null;
  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      pointerEvents="none"
      style={[
        styles.toast,
        { bottom: Math.max(insets.bottom, 12) + 14, backgroundColor: said.bad ? '#8c1d12' : '#24502f', opacity: rise, transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] },
      ]}
      testID="admin-toast"
    >
      <MaterialCommunityIcons color="#ffffff" name={said.bad ? 'alert-circle-outline' : 'check-circle-outline'} size={21} />
      <T color="#ffffff" size={13} style={{ flex: 1 }} weight="semi">{said.text}</T>
    </Animated.View>
  );
}

// ===== Frame and access =====

export function Notice({ icon, title, body, children, testID }: { icon: Icon; title: string; body: string; children?: ReactNode; testID: string }) {
  const colors = useColors();
  return (
    <Card style={{ alignItems: 'center', padding: 24, gap: 8, borderRadius: 26 }} testID={testID}>
      <View style={[styles.noticeIcon, { backgroundColor: colors.secondary }]}>
        <MaterialCommunityIcons color={colors.link} name={icon} size={32} />
      </View>
      <T size={19} style={{ textAlign: 'center' }} weight="title">{title}</T>
      <T size={13} soft style={{ textAlign: 'center' }}>{body}</T>
      {children}
    </Card>
  );
}

export function AdminFrame({ title, note, home = false, top, children, overlay, testID }: { title: string; note?: string; home?: boolean; top?: ReactNode; children: ReactNode; overlay?: ReactNode; testID: string }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const access = useAdminAccess();
  const back = () => (router.canGoBack() ? router.back() : router.replace((home ? '/home' : '/admin') as never));
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }} testID={testID}>
      <HoneycombBackground />
      <Row gap={12} style={[styles.header, { paddingTop: Math.max(insets.top, 14) + 4 }]}>
        <Pressable accessibilityLabel="رجوع" accessibilityRole="button" hitSlop={8} onPress={back} style={[styles.back, { backgroundColor: colors.card, borderColor: colors.border }]} testID={`${testID}-back`}>
          <MaterialCommunityIcons color={colors.foreground} name="arrow-right" size={20} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <T accessibilityRole="header" numberOfLines={1} size={21} weight="title">{title}</T>
          {note ? <T numberOfLines={1} size={11} soft style={{ marginTop: -3 }}>{note}</T> : null}
        </View>
        {home ? (
          <Pressable accessibilityRole="button" onPress={() => router.replace('/home')} style={[styles.shop, { backgroundColor: colors.card, borderColor: colors.border }]} testID="admin-to-shop">
            <MaterialCommunityIcons color={colors.link} name="storefront-outline" size={17} />
            <T size={12} weight="bold">المتجر</T>
          </Pressable>
        ) : null}
      </Row>
      {access === 'admin' ? (
        <>
          {top}
          {children}
        </>
      ) : (
        <View style={styles.body}>
          {access === 'loading' ? <ActivityIndicator color={colors.primary} size="large" style={{ marginTop: 60 }} /> : null}
          {access === 'signed-out' ? (
            <Notice body="سجّل دخولك بحساب الأدمن لتشوف لوحة الإدارة." icon="lock-outline" testID="admin-signed-out" title="لازم تسجّل دخول">
              <Button label="تسجيل الدخول" onPress={() => router.replace('/login')} style={{ alignSelf: 'stretch', marginTop: 8 }} testID="admin-login" />
            </Notice>
          ) : null}
          {access === 'not-admin' ? <Notice body="هالقسم لصاحب المتجر بس. طلباتك وحسابك بتلاقيهم بصفحة حسابك." icon="shield-lock-outline" testID="admin-refused" title="هالقسم مو إلك" /> : null}
          {access === 'offline' ? <Notice body="تأكد من الإنترنت، وبترجع اللوحة لحالها." icon="wifi-off" testID="admin-offline" title="ما في اتصال" /> : null}
        </View>
      )}
      {overlay}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { width: '100%', maxWidth: 620, alignSelf: 'center', paddingHorizontal: 16, paddingBottom: 8 },
  back: { width: 40, height: 40, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  shop: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6, borderRadius: 999, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 13, height: 38 },
  body: { width: '100%', maxWidth: 620, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 8 },
  card: { borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, padding: 14, gap: 10 },
  pill: { flexDirection: 'row-reverse', alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 1 },
  button: { minHeight: 50, borderRadius: 17, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 8 },
  gold: { backgroundColor: '#f9b021', shadowColor: '#d97b06', shadowOpacity: 0.28, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 4 },
  link: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 13, minHeight: 38 },
  input: { borderWidth: 1, borderRadius: 13, paddingHorizontal: 12, fontFamily: 'Cairo_600SemiBold', fontSize: 15, textAlign: 'right', width: '100%' },
  choice: { flexDirection: 'row-reverse', alignItems: 'center', gap: 9, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, minHeight: 46 },
  fold: { flexDirection: 'row-reverse', alignItems: 'center', gap: 9, minHeight: 50, paddingHorizontal: 14 },
  trio: { flex: 1, borderRadius: 15, paddingVertical: 8, paddingHorizontal: 6 },
  toast: { position: 'absolute', left: 16, right: 16, maxWidth: 560, marginHorizontal: 'auto', borderRadius: 17, paddingHorizontal: 15, paddingVertical: 12, flexDirection: 'row-reverse', alignItems: 'center', gap: 10, zIndex: 50, elevation: 12, shadowColor: '#000000', shadowOpacity: 0.25, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
  noticeIcon: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
});
