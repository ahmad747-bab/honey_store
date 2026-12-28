import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AdminFrame, Button, Card, Notice, Row, T, Toast, useSaid, useTone, type Icon, type Tone } from '@/components/admin/AdminKit';
import { Sheet, useAct } from '@/components/admin/AdminList';
import { PressableScale } from '@/components/motion/PressableScale';
import { Reveal } from '@/components/motion/Reveal';
import { PushCard } from '@/components/PushCard';
import { useColors } from '@/hooks/useColors';
import { adminError, count, money, useAdmin, useAdminAccess, type AdminHome, type Section, type Waiting } from '@/lib/admin';
import { prepareRing, ringNewOrder } from '@/lib/admin-ring';
import { nativeDriver } from '@/lib/motion';

const SECTIONS: Array<{ key: Section; label: string; icon: Icon }> = [
  { key: 'orders', label: 'الطلبات', icon: 'package-variant-closed' },
  { key: 'products', label: 'المنتجات', icon: 'beehive-outline' },
  { key: 'business', label: 'التجار والصيادلة', icon: 'store-check-outline' },
  { key: 'offers', label: 'العروض', icon: 'tag-heart-outline' },
  { key: 'messages', label: 'الرسايل', icon: 'message-text-outline' },
];

const DESK: Record<string, { section: Section; icon: Icon; tone: Tone }> = {
  orders: { section: 'orders', icon: 'clipboard-check-outline', tone: 'amber' },
  unpaid: { section: 'orders', icon: 'cash-clock', tone: 'teal' },
  refund: { section: 'orders', icon: 'cash-refund', tone: 'red' },
  failed: { section: 'orders', icon: 'alert-circle-outline', tone: 'red' },
  late: { section: 'orders', icon: 'clock-alert-outline', tone: 'red' },
  handover: { section: 'orders', icon: 'moped-outline', tone: 'clay' },
  business: { section: 'business', icon: 'store-clock-outline', tone: 'blue' },
  messages: { section: 'messages', icon: 'message-alert-outline', tone: 'green' },
  products: { section: 'products', icon: 'package-variant-remove', tone: 'plain' },
};

const open = (section: Section, params: Record<string, string> = {}) => router.push({ pathname: `/admin-${section}`, params } as never);

function Today({ home }: { home: AdminHome }) {
  const { sales, orders, diff } = home.today;
  return (
    <LinearGradient colors={['#5a2a0c', '#331606']} end={{ x: 0, y: 1 }} start={{ x: 1, y: 0 }} style={styles.today}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View>
          <T color="#e8cfa3" size={12} weight="medium">مبيعات اليوم</T>
          <Row gap={6} style={{ alignItems: 'baseline' }}>
            <T color="#ffd361" size={32} style={{ lineHeight: 48 }} testID="admin-sales" weight="bold">{money(sales)}</T>
            <T color="#e8cfa3" size={12}>ليرة</T>
          </Row>
          <T color="#ffefcc" size={12}>{orders === 0 ? 'ما وصل طلبات لسا اليوم' : `من ${count(orders, 'طلب', 'طلبين', 'طلبات')}`}</T>
        </View>
        {diff !== null && sales > 0 ? (
          <View style={styles.diff}>
            <MaterialCommunityIcons color="#ffd361" name={diff > 0 ? 'trending-up' : diff < 0 ? 'trending-down' : 'trending-neutral'} size={16} />
            <T color="#ffefcc" size={12} weight="bold">{diff === 0 ? 'متل مبارح' : `${Math.abs(diff)}% عن مبارح`}</T>
          </View>
        ) : null}
      </Row>
      <View accessibilityLabel={`مبيعات آخر سبع أيام: ${home.week.map((day) => `${day.label} ${money(day.value)}`).join('، ')}`} style={styles.bars}>
        {home.week.map((day, i) => (
          <View key={`${day.label}-${i}`} style={{ flex: 1, alignItems: 'center', gap: 2 }}>
            <View style={styles.barBox}>
              <View style={{ width: '100%', height: `${Math.max(day.part * 100, 5)}%`, borderRadius: 6, backgroundColor: i === home.week.length - 1 ? '#ffd361' : 'rgba(255,211,97,0.38)' }} />
            </View>
            <T color="#e8cfa3" numberOfLines={1} size={9} style={{ textAlign: 'center' }}>{day.label}</T>
          </View>
        ))}
      </View>
    </LinearGradient>
  );
}

/** Rings, drops in from the top and leads to the order. */
function NewOrder({ id, onDone }: { id: number; onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const [drop] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.spring(drop, { toValue: 1, speed: 12, bounciness: 10, useNativeDriver: nativeDriver }).start();
    const timer = setTimeout(onDone, 12_000);
    return () => clearTimeout(timer);
  }, [drop, onDone]);
  return (
    <Animated.View style={[styles.banner, { top: Math.max(insets.top, 12) + 4, transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-140, 0] }) }] }]}>
      <PressableScale
        accessibilityRole="button"
        onPress={() => {
          onDone();
          open('orders', { order: String(id) });
        }}
        style={styles.bannerIn}
        testID="admin-new-order"
      >
        <MaterialCommunityIcons color="#3a1a06" name="bell-ring" size={24} />
        <View style={{ flex: 1 }}>
          <T color="#3a1a06" size={15} weight="bold">{`وصل طلب جديد #${id}`}</T>
          <T color="#6d3a00" size={12}>اكبس لتفتحه</T>
        </View>
        <MaterialCommunityIcons color="#3a1a06" name="chevron-left" size={24} />
      </PressableScale>
    </Animated.View>
  );
}

function ConfirmAll({ busy, onConfirm, onClose }: { busy: boolean; onConfirm: (ids: number[]) => void; onClose: () => void }) {
  const colors = useColors();
  const waiting = useAdmin<Waiting>('orders/waiting');
  if (!waiting.data) {
    return waiting.isError ? <Notice body={adminError(waiting.error)} icon="wifi-off" testID="confirm-all-error" title="ما وصلت القائمة" /> : <ActivityIndicator color={colors.primary} size="large" style={{ margin: 60 }} />;
  }
  const { ready, aside, total } = waiting.data;
  const label = count(ready.length, 'طلب', 'طلبين', 'طلبات');
  return (
    <>
      <View>
        <T size={20} weight="title">{ready.length ? `بلّش تجهيز ${label}؟` : 'ما في طلبات جاهزة للتجهيز'}</T>
        {ready.length ? <T soft>{`مجموعها ${money(total)} ليرة.`}</T> : null}
      </View>
      {ready.length ? (
        <Card style={{ gap: 6 }}>
          {ready.map((order) => (
            <Row key={order.id}>
              <T size={12} soft weight="bold">{`#${order.id}`}</T>
              <T numberOfLines={1} size={13} style={{ flex: 1 }}>{`${order.name}، ${order.city}`}</T>
              <T size={13} weight="bold">{money(order.total)}</T>
            </Row>
          ))}
        </Card>
      ) : null}
      {aside.length ? (
        <Card style={{ gap: 4 }}>
          <T weight="bold">{`على جنب: ${count(aside.length, 'طلب', 'طلبين', 'طلبات')} دفعتها ما تأكدت`}</T>
          <T size={12} soft>تأكد من وصول المبلغ على شام كاش، وبعدها بلّش تجهيزها من صفحة الطلب.</T>
        </Card>
      ) : null}
      {ready.length ? <Button busy={busy} icon="check-all" label={`بلّش تجهيز ${label}`} onPress={() => onConfirm(ready.map((order) => order.id))} testID="confirm-all-go" /> : null}
      <Button kind="quiet" label="رجوع" onPress={onClose} testID="confirm-all-back" />
    </>
  );
}

export default function AdminScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const tone = useTone();
  const focused = useIsFocused();
  const access = useAdminAccess();
  const query = useAdmin<AdminHome>('home', 5000, access === 'admin');
  const home = query.data;
  const { said, say } = useSaid();
  const { act, busy } = useAct(say);
  const [confirming, setConfirming] = useState(false);
  const [arrived, setArrived] = useState<number | null>(null);
  const [pulling, setPulling] = useState(false);
  const newest = useRef<number | null>(null);
  const hide = useRef(() => setArrived(null)).current;

  useEffect(() => {
    if (!home) return;
    if (newest.current !== null && home.newest > newest.current) {
      setArrived(home.newest);
      ringNewOrder();
    }
    newest.current = home.newest;
  }, [home]);

  const confirm = async (ids: number[]) => {
    if (await act('orders/prepare-all', { ids })) setConfirming(false);
  };

  return (
    <AdminFrame
      home
      note={home?.date}
      overlay={
        <>
          {arrived !== null && focused ? <NewOrder id={arrived} key={arrived} onDone={hide} /> : null}
          {confirming ? null : <Toast said={said} />}
          <Sheet onClose={() => setConfirming(false)} open={confirming} said={said} testID="confirm-all">
            {confirming ? <ConfirmAll busy={busy} onClose={() => setConfirming(false)} onConfirm={(ids) => void confirm(ids)} /> : null}
          </Sheet>
        </>
      }
      testID="admin-home"
      title="لوحة الإدارة"
    >
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 24 }]}
        onTouchStart={prepareRing}
        refreshControl={
          <RefreshControl
            onRefresh={() => {
              setPulling(true);
              void query.refetch().finally(() => setPulling(false));
            }}
            refreshing={pulling}
            tintColor={colors.primary}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {!home ? (
          query.isError ? (
            <Notice body={adminError(query.error)} icon="wifi-off" testID="admin-home-error" title="ما وصلت الأرقام">
              <Button busy={query.isFetching} kind="quiet" label="جرّب مرة تانية" onPress={() => void query.refetch()} style={{ alignSelf: 'stretch', marginTop: 8 }} testID="admin-home-retry" />
            </Notice>
          ) : (
            <ActivityIndicator color={colors.primary} size="large" style={{ marginTop: 80 }} />
          )
        ) : (
          <>
            <Reveal>
              <Today home={home} />
            </Reveal>

            <Reveal index={1}>
              <Row gap={6} style={{ alignItems: 'stretch' }}>
                {home.stages.map((stage) => (
                  <PressableScale accessibilityRole="button" key={stage.status} onPress={() => open('orders', { status: stage.status })} style={[styles.stage, { backgroundColor: colors.card, borderColor: stage.count ? colors.primary : colors.border }]} testID={`stage-${stage.status}`}>
                    <T size={19} style={{ textAlign: 'center' }} weight="bold">{stage.count}</T>
                    <T adjustsFontSizeToFit numberOfLines={1} size={width < 360 ? 9 : 10.5} soft style={{ textAlign: 'center' }} weight="medium">{stage.label}</T>
                  </PressableScale>
                ))}
              </Row>
            </Reveal>

            <Reveal index={2}>
              <Card style={{ padding: 0, gap: 0, overflow: 'hidden' }} testID="admin-desk">
                <Row style={{ padding: 14, paddingBottom: 8 }}>
                  <MaterialCommunityIcons color={colors.link} name="desk-lamp" size={21} />
                  <T size={17} style={{ flex: 1 }} weight="title">مكتبي</T>
                  {home.desk.length ? <T size={11} soft>شغل ناطرك</T> : null}
                </Row>
                {home.desk.length === 0 ? (
                  <Row style={{ padding: 14, paddingTop: 2 }}>
                    <MaterialCommunityIcons color={tone('green')[1]} name="check-circle-outline" size={20} />
                    <T style={{ flex: 1 }}>كل شي تمام، ما في شي ناطرك.</T>
                  </Row>
                ) : null}
                {home.desk.map((task) => {
                  const look = DESK[task.key];
                  if (!look) return null;
                  const [background, color] = tone(look.tone);
                  return (
                    <PressableScale accessibilityRole="button" key={task.key} onPress={() => open(look.section, task.status ? { status: task.status } : {})} pressedScale={0.98} style={[styles.task, { borderColor: colors.border }]} testID={`desk-${task.key}`}>
                      <View style={[styles.taskIcon, { backgroundColor: background }]}>
                        <MaterialCommunityIcons color={color} name={look.icon} size={19} />
                      </View>
                      <T size={13.5} style={{ flex: 1 }} weight="semi">{task.label}</T>
                      <T size={17} weight="bold">{task.count}</T>
                      <MaterialCommunityIcons color={colors.mutedForeground} name="chevron-left" size={20} />
                    </PressableScale>
                  );
                })}
                {home.counts.orders > 0 ? (
                  <View style={{ padding: 14, paddingTop: 10 }}>
                    <Button icon="check-all" label="بلّش تجهيز الكل" onPress={() => setConfirming(true)} testID="confirm-all-open" />
                  </View>
                ) : null}
              </Card>
            </Reveal>

            <Reveal index={3}>
              <View style={styles.grid}>
                {SECTIONS.map((section, i) => {
                  const badge = home.counts[section.key] > 0 ? <View style={styles.badge}><T color="#3a1a06" size={11} weight="bold">{home.counts[section.key]}</T></View> : null;
                  return i === 0 ? (
                  <PressableScale accessibilityRole="button" key={section.key} onPress={() => open(section.key)} style={[styles.section, styles.sectionWide, { backgroundColor: colors.card, borderColor: colors.border }]} testID={`section-${section.key}`}>
                    <MaterialCommunityIcons color={colors.link} name={section.icon} size={23} />
                    <T numberOfLines={1} size={13} style={{ flex: 1 }} weight="bold">{section.label}</T>
                    {badge}
                  </PressableScale>
                  ) : (
                  <PressableScale accessibilityRole="button" key={section.key} onPress={() => open(section.key)} style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]} testID={`section-${section.key}`}>
                    <Row style={{ justifyContent: 'space-between', minHeight: 26 }}>
                      <MaterialCommunityIcons color={colors.link} name={section.icon} size={25} />
                      {badge}
                    </Row>
                    <T numberOfLines={1} size={13} weight="bold">{section.label}</T>
                  </PressableScale>
                  );
                })}
              </View>
            </Reveal>

            <Reveal index={4}>
              <PushCard reason="منخبرك أول ما يوصل طلب جديد، حتى والتطبيق مسكّر." />
            </Reveal>
            <T size={11.5} soft style={{ textAlign: 'center' }}>الموردين والمندوبين والعروض الجديدة من لوحة الموقع.</T>
          </>
        )}
      </ScrollView>
    </AdminFrame>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 620, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 4, gap: 13, flexGrow: 1 },
  today: { borderRadius: 26, padding: 17, gap: 12 },
  diff: { flexDirection: 'row-reverse', alignItems: 'center', gap: 5, borderRadius: 999, backgroundColor: 'rgba(255,239,204,0.12)', paddingHorizontal: 10, paddingVertical: 3 },
  bars: { flexDirection: 'row-reverse', gap: 7 },
  barBox: { width: '100%', height: 46, justifyContent: 'flex-end' },
  stage: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 16, paddingVertical: 7, paddingHorizontal: 3 },
  task: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, paddingHorizontal: 14, minHeight: 54, borderTopWidth: StyleSheet.hairlineWidth },
  taskIcon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 9 },
  section: { flexGrow: 1, flexBasis: '45%', gap: 7, borderWidth: StyleSheet.hairlineWidth, borderRadius: 18, padding: 13 },
  sectionWide: { flexBasis: '100%', flexDirection: 'row-reverse', alignItems: 'center', gap: 9 },
  badge: { minWidth: 24, height: 24, borderRadius: 12, backgroundColor: '#f9b021', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  banner: { position: 'absolute', left: 12, right: 12, maxWidth: 560, marginHorizontal: 'auto', zIndex: 60 },
  bannerIn: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, borderRadius: 20, backgroundColor: '#ffd361', paddingHorizontal: 16, paddingVertical: 11, shadowColor: '#000000', shadowOpacity: 0.3, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 14 },
});
