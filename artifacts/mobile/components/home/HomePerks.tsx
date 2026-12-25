import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useIsFocused } from 'expo-router';
import { useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { HoneyJar } from '@/components/cabinet/HoneyJar';
import { useTimeLeft } from '@/components/Countdown';
import { Honeycomb } from '@/components/hive/Honeycomb';
import { PressableScale } from '@/components/motion/PressableScale';
import { usePerkText } from '@/components/PerkScreen';
import { useColors } from '@/hooks/useColors';
import { daysText, ordersText } from '@/lib/days';
import { useLoop } from '@/lib/motion';
import { useCabinet, useHive, useRoyalOffer } from '@/lib/perks';
import { useShake } from '@/lib/shake';

/** Shown while a royal offer is hiding; a shake of the phone on the home screen opens it too. */
export function RoyalTeaser() {
  const { t, row, edge, align, writing } = usePerkText();
  const focused = useIsFocused();
  const offer = useRoyalOffer();
  const left = useTimeLeft(offer.data?.available ? offer.data.endsAt : null);
  const wiggle = useLoop(110, { yoyo: true });
  const rest = useLoop(1100, { yoyo: true, pause: 500 });
  const jolts = useRef<number[]>([]);
  const waiting = left !== null && offer.data?.revealed === false;
  const open = () => router.push('/royal' as never);
  const { access } = useShake(focused && waiting, () => {
    const now = Date.now();
    jolts.current = [...jolts.current.filter((time) => now - time < 1200), now];
    if (jolts.current.length < 4) return;
    jolts.current = [];
    open();
  });
  if (!waiting) return null;

  const clock = [left.hours, left.minutes, left.seconds].map((part) => String(part).padStart(2, '0')).join(':');
  const turn = Animated.multiply(Animated.subtract(wiggle, 0.5), rest);
  return (
    <PressableScale accessibilityRole="button" onPress={open} testID="home-royal">
      <LinearGradient colors={['#6e350f', '#2b1405']} end={{ x: 1, y: 1 }} start={{ x: 0, y: 0 }} style={[styles.royal, { flexDirection: row }]}>
        <Animated.View style={[styles.phone, { transform: [{ rotate: turn.interpolate({ inputRange: [-0.5, 0.5], outputRange: ['-20deg', '20deg'] }) }] }]}>
          <MaterialCommunityIcons color="#3a1a06" name="cellphone" size={34} />
          <View style={styles.crown}>
            <MaterialCommunityIcons color="#a65109" name="crown" size={14} />
          </View>
        </Animated.View>
        <View style={{ flex: 1, alignItems: edge }}>
          <Text style={[styles.royalTitle, { textAlign: align, writingDirection: writing }]}>{t('في عرض ملكي مخبّى', 'A royal offer is hiding')}</Text>
          <Text style={[styles.royalBody, { textAlign: align, writingDirection: writing }]}>
            {access === 'ready' ? t('هزّ موبايلك لتكشفه', 'Shake your phone to reveal it') : t('اضغط هون واكسر الخلية', 'Tap here and break the cell')}
          </Text>
        </View>
        <Text style={styles.clock}>{clock}</Text>
      </LinearGradient>
    </PressableScale>
  );
}

/** Two living tiles: the honeycomb that fills with orders, and the jar that runs out first. */
export function HomePerks() {
  const colors = useColors();
  const { t, locale, row, writing } = usePerkText();
  const hive = useHive().data;
  const cabinet = useCabinet().data;
  const first = cabinet?.jars[0];

  const hiveText = !hive
    ? t('كل طلب بيعبّي خلية', 'Every order fills a cell')
    : hive.ready
      ? t(`خصم ${hive.ready.percent}% جاهز!`, `${hive.ready.percent}% off is ready!`)
      : t(`باقي ${ordersText(hive.ordersLeft, 'ar')} للخصم`, `${ordersText(hive.ordersLeft, 'en')} to a discount`);
  const cabinetText = !first
    ? t('منخبرك قبل ما يخلص عسلك', 'Know before your honey runs out')
    : first.daysLeft > 0
      ? t(`${first.product?.nameAr ?? ''}: ${daysText(first.daysLeft, 'ar')}`, `${first.product?.nameEn ?? ''}: ${daysText(first.daysLeft, 'en')}`)
      : t(`${first.product?.nameAr ?? ''}: خلص تقريبًا`, `${first.product?.nameEn ?? ''}: almost empty`);
  const tile = { backgroundColor: colors.card, borderColor: colors.border };

  return (
    <View style={styles.wrap}>
      <RoyalTeaser />
      <View style={{ flexDirection: row, gap: 10 }}>
        {hive?.enabled === false ? null : (
          <PressableScale accessibilityRole="button" onPress={() => router.push('/hive' as never)} style={[styles.tile, tile, hive?.ready ? { borderColor: colors.primary, borderWidth: 2 } : null]} testID="home-hive">
            <View style={styles.art}>
              <Honeycomb cells={hive?.cells ?? 6} filled={hive?.filled ?? 0} percent={hive?.ready?.percent ?? hive?.percent ?? 15} width={98} />
            </View>
            <Text style={[styles.tileTitle, { color: colors.foreground }]}>{t('خليتي', 'My hive')}</Text>
            <Text numberOfLines={2} style={[styles.tileBody, { color: hive?.ready ? colors.link : colors.mutedForeground, writingDirection: writing }]}>{hiveText}</Text>
          </PressableScale>
        )}
        <PressableScale accessibilityRole="button" onPress={() => router.push('/cabinet' as never)} style={[styles.tile, tile]} testID="home-cabinet">
          <View style={styles.art}>
            <HoneyJar image={first?.product?.imageRef} percent={first?.percentLeft ?? 70} width={72} />
            {first?.isLow ? (
              <View style={styles.low}>
                <MaterialCommunityIcons color="#ffffff" name="bell-ring" size={13} />
              </View>
            ) : null}
          </View>
          <Text style={[styles.tileTitle, { color: colors.foreground }]}>{t('خزانتي', 'My cabinet')}</Text>
          <Text numberOfLines={2} style={[styles.tileBody, { color: first?.isLow ? colors.destructive : colors.mutedForeground, writingDirection: writing }]}>{cabinetText}</Text>
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 14, gap: 12 },
  royal: { alignItems: 'center', gap: 14, borderRadius: 24, borderWidth: 1.5, borderColor: '#f2a516', padding: 14 },
  phone: { width: 54, height: 54, borderRadius: 18, backgroundColor: '#ffd361', alignItems: 'center', justifyContent: 'center' },
  crown: { position: 'absolute', top: 18 },
  royalTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 18, lineHeight: 29, color: '#ffd361' },
  royalBody: { fontFamily: 'Cairo_500Medium', fontSize: 12, lineHeight: 20, color: '#ffefcc' },
  clock: { fontFamily: 'Cairo_700Bold', fontSize: 14, lineHeight: 22, color: '#ffefcc', fontVariant: ['tabular-nums'] },
  tile: { flex: 1, alignItems: 'center', borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, paddingVertical: 14, paddingHorizontal: 10 },
  art: { height: 104, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  low: { position: 'absolute', top: 2, right: -6, width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: '#ffffff', backgroundColor: '#b91c1c', alignItems: 'center', justifyContent: 'center' },
  tileTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 17, lineHeight: 28 },
  tileBody: { fontFamily: 'Cairo_500Medium', fontSize: 11, lineHeight: 19, textAlign: 'center' },
});
