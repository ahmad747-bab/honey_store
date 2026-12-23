import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useIsFocused } from 'expo-router';
import { useEffect, useId, useRef, useState, type ComponentProps } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';
import { AssistantIcon } from '@/components/AssistantIcon';
import { nativeDriver, useLoop, usePressScale } from '@/lib/motion';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useCart } from '@/providers/CartProvider';

export type GuestNavigationTab = 'home' | 'categories' | 'cart' | 'account';

type GuestBottomNavigationProps = {
  activeTab: GuestNavigationTab;
  locale: 'ar' | 'en';
  bottomInset: number;
  onNavigate: (tab: GuestNavigationTab) => void;
};

type Tab = {
  id: GuestNavigationTab;
  icon: ComponentProps<typeof MaterialCommunityIcons>['name'];
  activeIcon: ComponentProps<typeof MaterialCommunityIcons>['name'];
  labelAr: string;
  labelEn: string;
};

const tabs: Tab[] = [
  { id: 'home', icon: 'home-variant-outline', activeIcon: 'home-variant', labelAr: 'الرئيسية', labelEn: 'Home' },
  { id: 'categories', icon: 'hexagon-multiple-outline', activeIcon: 'hexagon-multiple', labelAr: 'التصنيفات', labelEn: 'Categories' },
  { id: 'cart', icon: 'basket-outline', activeIcon: 'basket', labelAr: 'السلة', labelEn: 'Cart' },
  { id: 'account', icon: 'account-circle-outline', activeIcon: 'account-circle', labelAr: 'حسابي', labelEn: 'Account' },
];

/** Places on the bar, in reading order; the assistant sits in the middle. */
const slots = ['home', 'categories', 'assistant', 'cart', 'account'] as const;
const slotOf = (tab: GuestNavigationTab, rtl: boolean) => {
  const index = slots.indexOf(tab);
  return rtl ? slots.length - 1 - index : index;
};

const DOME = 20;
const BAR = 64;
const PILL = { width: 50, height: 32 };

/** Centre of the cart button on the screen, for the product that flies into it. */
export function cartTabCenter({ width, height, bottomInset, rtl }: { width: number; height: number; bottomInset: number; rtl: boolean }) {
  return {
    x: (width / slots.length) * (slotOf('cart', rtl) + 0.5),
    y: height - Math.max(bottomInset, 8) - BAR + 23,
  };
}

/** Every screen draws its own bar, so the last tab is kept here: the gold mark slides from it. */
let lastTab: GuestNavigationTab = 'home';

const tapFeedback = () => {
  if (Platform.OS !== 'web') void Haptics.selectionAsync().catch(() => undefined);
};

/** Outline with rounded corners and a dome under the assistant. */
function barPath(width: number, height: number) {
  const c = width / 2;
  const top = `M0 ${DOME + 26}Q0 ${DOME} 26 ${DOME}H${c - 64}C${c - 42} ${DOME} ${c - 40} 1 ${c} 1C${c + 40} 1 ${c + 42} ${DOME} ${c + 64} ${DOME}H${width - 26}Q${width} ${DOME} ${width} ${DOME + 26}`;
  return { top, fill: `${top}V${height}H0Z` };
}

function CartBadge({ count }: { count: number }) {
  const [bump] = useState(() => new Animated.Value(1));
  const previous = useRef(count);
  useEffect(() => {
    const grew = count > previous.current;
    previous.current = count;
    if (!grew) return;
    // Waits for the flying product to land.
    Animated.sequence([
      Animated.delay(560),
      Animated.timing(bump, { toValue: 1.55, duration: 130, useNativeDriver: nativeDriver }),
      Animated.spring(bump, { toValue: 1, speed: 14, bounciness: 16, useNativeDriver: nativeDriver }),
    ]).start();
  }, [bump, count]);
  if (count <= 0) return null;
  return (
    <Animated.View style={[styles.badge, { transform: [{ scale: bump }] }]} testID="cart-badge">
      <Text style={styles.badgeText}>{count > 99 ? '99+' : count}</Text>
    </Animated.View>
  );
}

function TabButton({ tab, active, arabic, onPress, badge }: { tab: Tab; active: boolean; arabic: boolean; onPress: () => void; badge?: number }) {
  const press = usePressScale(0.86);
  const [lift] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.spring(lift, { toValue: active ? 1 : 0, delay: active ? 130 : 0, speed: 12, bounciness: 14, useNativeDriver: nativeDriver }).start();
  }, [active, lift]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={styles.tab}
      testID={`guest-tab-${tab.id}`}
    >
      <Animated.View style={[styles.tabInner, { transform: [{ scale: press.scale }] }]}>
        <Animated.View
          style={[
            styles.icon,
            {
              transform: [
                { scale: lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.1] }) },
                { rotate: lift.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['0deg', '-9deg', '0deg'] }) },
              ],
            },
          ]}
        >
          {/* The two icons cross-fade, so the dark one shows only once the gold mark is under it. */}
          <Animated.View style={{ opacity: lift.interpolate({ inputRange: [0.5, 0.8], outputRange: [1, 0], extrapolate: 'clamp' }) }}>
            <MaterialCommunityIcons color="#f3d9a4" name={tab.icon} size={23} />
          </Animated.View>
          <Animated.View
            style={[styles.activeIcon, { opacity: lift.interpolate({ inputRange: [0.5, 0.8], outputRange: [0, 1], extrapolate: 'clamp' }) }]}
          >
            <MaterialCommunityIcons color="#2b1405" name={tab.activeIcon} size={23} />
          </Animated.View>
          {badge ? <CartBadge count={badge} /> : null}
        </Animated.View>
        <Text
          numberOfLines={1}
          style={[
            styles.label,
            { color: active ? '#ffd361' : '#e6c894', fontFamily: active ? 'Cairo_700Bold' : 'Cairo_500Medium', writingDirection: arabic ? 'rtl' : 'ltr' },
          ]}
        >
          {arabic ? tab.labelAr : tab.labelEn}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

function AssistantTab({ arabic }: { arabic: boolean }) {
  const press = usePressScale(0.9);
  const float = useLoop(1900, { yoyo: true });
  const halo = useLoop(2400);
  return (
    <Pressable
      accessibilityLabel={arabic ? 'اسأل المساعد' : 'Ask the assistant'}
      accessibilityRole="button"
      onPress={() => {
        tapFeedback();
        router.push('/assistant' as never);
      }}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={styles.tab}
      testID="guest-tab-assistant"
    >
      <Animated.View
        style={[
          styles.assistantWrap,
          { transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [1, -4] }) }, { scale: press.scale }] },
        ]}
      >
        <Animated.View
          style={[
            styles.halo,
            {
              opacity: halo.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.55, 0] }),
              transform: [{ scale: halo.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.55] }) }],
            },
          ]}
        />
        <LinearGradient colors={['#ffd361', '#f2a516', '#d57d08']} end={{ x: 0.8, y: 1 }} start={{ x: 0.2, y: 0 }} style={styles.assistant}>
          <AssistantIcon onGold size={35} />
        </LinearGradient>
      </Animated.View>
      <Text numberOfLines={1} style={[styles.label, styles.assistantLabel, { writingDirection: arabic ? 'rtl' : 'ltr' }]}>
        {arabic ? 'المساعد' : 'Assistant'}
      </Text>
    </Pressable>
  );
}

export function GuestBottomNavigation({ activeTab, locale, bottomInset, onNavigate }: GuestBottomNavigationProps) {
  const arabic = locale === 'ar';
  const { automaticDirection, layoutDirection } = useAppPreferences();
  const rtl = automaticDirection ? arabic : layoutDirection === 'rtl';
  const { itemCount } = useCart();
  const focused = useIsFocused();
  const window = useWindowDimensions();
  const [width, setWidth] = useState(window.width);
  const id = `bar${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [mark] = useState(() => new Animated.Value(slotOf(lastTab, rtl)));
  const inset = Math.max(bottomInset, 8);
  const height = DOME + BAR + inset;
  const slot = width / slots.length;
  const path = barPath(width, height);

  useEffect(() => {
    if (!focused) return;
    mark.setValue(slotOf(lastTab, rtl));
    lastTab = activeTab;
    Animated.spring(mark, { toValue: slotOf(activeTab, rtl), speed: 11, bounciness: 9, useNativeDriver: nativeDriver }).start();
  }, [activeTab, focused, mark, rtl]);

  const renderTab = (tab: Tab) => (
    <TabButton
      active={tab.id === activeTab}
      arabic={arabic}
      badge={tab.id === 'cart' ? itemCount : undefined}
      key={tab.id}
      onPress={() => (tab.id === 'account' ? router.push({ pathname: '/account' }) : onNavigate(tab.id))}
      tab={tab}
    />
  );

  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} pointerEvents="box-none" style={[styles.wrap, { height }]}>
      <Svg height={height} pointerEvents="none" style={StyleSheet.absoluteFill} width={width}>
        <Defs>
          <SvgGradient id={id} x1="0" x2="0" y1="0" y2="1">
            <Stop offset="0" stopColor="#5a2a0c" />
            <Stop offset="0.45" stopColor="#3a1a08" />
            <Stop offset="1" stopColor="#241007" />
          </SvgGradient>
        </Defs>
        <Path d={path.fill} fill={`url(#${id})`} />
        <Path d={path.top} fill="none" stroke="#f2a516" strokeOpacity={0.75} strokeWidth={1.6} />
      </Svg>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.mark,
          {
            left: (slot - PILL.width) / 2,
            transform: [{ translateX: mark.interpolate({ inputRange: [0, slots.length - 1], outputRange: [0, slot * (slots.length - 1)] }) }],
          },
        ]}
      >
        <LinearGradient colors={['#ffdc7a', '#f2a516']} style={styles.markFill} />
      </Animated.View>
      <View pointerEvents="box-none" style={[styles.row, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        {tabs.slice(0, 2).map(renderTab)}
        <AssistantTab arabic={arabic} />
        {tabs.slice(2).map(renderTab)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The dome rises over the page; the page stays visible on both sides of it.
  wrap: { marginTop: -DOME },
  row: { height: BAR, marginTop: DOME },
  tab: { flex: 1, minWidth: 0, height: BAR, alignItems: 'center', justifyContent: 'flex-start' },
  tabInner: { alignItems: 'center', paddingTop: 7 },
  icon: { width: PILL.width, height: PILL.height, alignItems: 'center', justifyContent: 'center' },
  activeIcon: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 10.5, lineHeight: 17, marginTop: 3 },
  mark: { position: 'absolute', top: DOME + 7, width: PILL.width, height: PILL.height },
  markFill: { flex: 1, borderRadius: 16 },
  badge: {
    position: 'absolute',
    top: -4,
    right: 3,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#c62020',
    borderWidth: 1.5,
    borderColor: '#fff3d6',
  },
  badgeText: { fontFamily: 'Cairo_700Bold', fontSize: 9.5, lineHeight: 14, color: '#ffffff' },
  assistantWrap: { width: 58, height: 58, marginTop: -16, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', width: 58, height: 58, borderRadius: 29, backgroundColor: '#ffbf33' },
  assistant: { width: 56, height: 56, borderRadius: 28, borderWidth: 2.5, borderColor: '#fff3d6', alignItems: 'center', justifyContent: 'center' },
  assistantLabel: { color: '#ffd361', fontFamily: 'Cairo_700Bold', marginTop: 0 },
});
