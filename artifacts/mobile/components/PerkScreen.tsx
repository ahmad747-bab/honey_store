import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { ComponentProps, ReactNode } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HoneycombBackground } from '@/components/HoneycombBackground';
import { PressableScale } from '@/components/motion/PressableScale';
import { useColors } from '@/hooks/useColors';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';

type Icon = ComponentProps<typeof MaterialCommunityIcons>['name'];

export function usePerkText() {
  const { locale } = useAppPreferences();
  const isArabic = locale === 'ar';
  return {
    locale,
    isArabic,
    t: (ar: string, en: string) => (isArabic ? ar : en),
    row: (isArabic ? 'row-reverse' : 'row') as 'row' | 'row-reverse',
    align: (isArabic ? 'right' : 'left') as 'right' | 'left',
    edge: (isArabic ? 'flex-end' : 'flex-start') as 'flex-end' | 'flex-start',
    writing: (isArabic ? 'rtl' : 'ltr') as 'rtl' | 'ltr',
  };
}

/** Frame shared by the honeycomb, cabinet and royal screens: back button, title, content. */
export function PerkScreen({
  title,
  background,
  onDark = false,
  refreshing = false,
  onRefresh,
  children,
  overlay,
  testID,
}: {
  title: string;
  background?: ReactNode;
  onDark?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  children: ReactNode;
  overlay?: ReactNode;
  testID: string;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { row, isArabic, t } = usePerkText();
  return (
    <View style={[styles.screen, { backgroundColor: onDark ? '#1a0a04' : colors.background }]} testID={testID}>
      {background ?? <HoneycombBackground />}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 14) + 6, flexDirection: row }]}>
        <Pressable
          accessibilityLabel={t('رجوع', 'Back')}
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))}
          style={[styles.back, onDark ? styles.backDark : { backgroundColor: colors.card, borderColor: colors.border }]}
          testID={`${testID}-back`}
        >
          <MaterialCommunityIcons color={onDark ? '#ffefcc' : colors.foreground} name={isArabic ? 'arrow-right' : 'arrow-left'} size={20} />
        </Pressable>
        <Text accessibilityRole="header" style={[styles.title, { color: onDark ? '#ffd361' : colors.foreground }]}>
          {title}
        </Text>
        <View style={styles.backSpace} />
      </View>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 24 }]}
        refreshControl={onRefresh ? <RefreshControl onRefresh={onRefresh} refreshing={refreshing} tintColor={colors.primary} /> : undefined}
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
      {overlay}
    </View>
  );
}

export function PerkButton({
  label,
  icon,
  onPress,
  busy = false,
  disabled = false,
  quiet = false,
  onDark = false,
  testID,
}: {
  label: string;
  icon?: Icon;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
  /** The second choice on the screen: outlined instead of gold. */
  quiet?: boolean;
  onDark?: boolean;
  testID: string;
}) {
  const colors = useColors();
  const { row } = usePerkText();
  const color = quiet ? (onDark ? '#ffefcc' : colors.foreground) : '#3a1a06';
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ busy, disabled }}
      disabled={busy || disabled}
      onPress={onPress}
      style={[
        styles.button,
        { flexDirection: row, opacity: disabled ? 0.5 : 1 },
        quiet
          ? {
              borderWidth: 1,
              borderColor: onDark ? 'rgba(255,211,97,0.45)' : colors.border,
              backgroundColor: onDark ? 'rgba(255,239,204,0.08)' : colors.card,
            }
          : styles.gold,
      ]}
      testID={testID}
    >
      {busy ? (
        <ActivityIndicator color={color} />
      ) : (
        <>
          {icon ? <MaterialCommunityIcons color={color} name={icon} size={20} /> : null}
          <Text style={[styles.buttonText, { color }]}>{label}</Text>
        </>
      )}
    </PressableScale>
  );
}

/** An empty screen that says why and what to do: nothing yet, a failed request, or signed out. */
export function PerkMessage({
  icon,
  title,
  body,
  children,
  onDark = false,
  testID,
}: {
  icon: Icon;
  title: string;
  body: string;
  children?: ReactNode;
  onDark?: boolean;
  testID: string;
}) {
  const colors = useColors();
  const { writing } = usePerkText();
  return (
    <View
      style={[styles.message, onDark ? styles.messageDark : { backgroundColor: colors.card, borderColor: colors.border }]}
      testID={testID}
    >
      <View style={[styles.messageIcon, { backgroundColor: onDark ? 'rgba(249,176,33,0.16)' : colors.secondary }]}>
        <MaterialCommunityIcons color={onDark ? '#ffd361' : colors.link} name={icon} size={34} />
      </View>
      <Text style={[styles.messageTitle, { color: onDark ? '#ffd361' : colors.foreground, writingDirection: writing }]}>{title}</Text>
      <Text style={[styles.messageBody, { color: onDark ? '#ffefcc' : colors.mutedForeground, writingDirection: writing }]}>{body}</Text>
      {children ? <View style={styles.messageActions}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingBottom: 6 },
  back: { width: 40, height: 40, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  backDark: { backgroundColor: 'rgba(255,239,204,0.1)', borderColor: 'rgba(255,211,97,0.35)' },
  backSpace: { width: 40 },
  title: { fontFamily: 'ElMessiri_700Bold', fontSize: 22, lineHeight: 34 },
  content: { width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: 18, paddingTop: 8, flexGrow: 1, gap: 16 },
  button: { minHeight: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 9, paddingHorizontal: 18 },
  gold: {
    backgroundColor: '#f9b021',
    shadowColor: '#d97b06',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  buttonText: { fontFamily: 'Cairo_700Bold', fontSize: 15, lineHeight: 25 },
  message: { alignItems: 'center', gap: 8, borderRadius: 28, borderWidth: StyleSheet.hairlineWidth, padding: 24, marginTop: 12 },
  messageDark: { backgroundColor: 'rgba(58,26,6,0.72)', borderColor: 'rgba(255,211,97,0.28)' },
  messageIcon: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  messageTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 20, lineHeight: 32, textAlign: 'center' },
  messageBody: { fontFamily: 'Cairo_400Regular', fontSize: 14, lineHeight: 25, textAlign: 'center' },
  messageActions: { alignSelf: 'stretch', gap: 10, marginTop: 10 },
});
