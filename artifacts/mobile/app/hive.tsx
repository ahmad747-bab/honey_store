import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { ComponentProps } from 'react';
import { ActivityIndicator, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Honeycomb } from '@/components/hive/Honeycomb';
import { Confetti } from '@/components/motion/Confetti';
import { Reveal } from '@/components/motion/Reveal';
import { PerkButton, PerkMessage, PerkScreen, usePerkText } from '@/components/PerkScreen';
import { useColors } from '@/hooks/useColors';
import { ordersText } from '@/lib/days';
import { useHive } from '@/lib/perks';
import { useAuth } from '@/providers/AuthProvider';

type Icon = ComponentProps<typeof MaterialCommunityIcons>['name'];

function Steps({ cells, percent }: { cells: number; percent: number }) {
  const colors = useColors();
  const { t, row, align, writing } = usePerkText();
  const steps: Array<{ icon: Icon; text: string }> = [
    { icon: 'package-variant-closed-check', text: t('كل طلب بيوصلك بيعبّي خلية عسل.', 'Every order you receive fills one cell.') },
    { icon: 'hexagon-multiple', text: t(`لما تتعبّى ${cells} خلايا بيكتمل القرص.`, `Fill ${cells} cells to complete the comb.`) },
    { icon: 'crown', text: t(`بتكسب خصم ${percent}% على طلبك الجاي من التطبيق، وبينحسب لحاله.`, `You get ${percent}% off your next order in the app, applied for you.`) },
  ];
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      {steps.map((step, i) => (
        <View key={step.icon} style={[styles.step, { flexDirection: row }]}>
          <View style={[styles.stepIcon, { backgroundColor: colors.secondary }]}>
            <MaterialCommunityIcons color={colors.link} name={step.icon} size={20} />
          </View>
          <Text style={[styles.stepText, { color: colors.foreground, textAlign: align, writingDirection: writing }]}>{step.text}</Text>
          <Text style={[styles.stepNumber, { color: colors.border }]}>{i + 1}</Text>
        </View>
      ))}
    </View>
  );
}

export default function HiveScreen() {
  const colors = useColors();
  const { t, locale, row, writing } = usePerkText();
  const { width } = useWindowDimensions();
  const { accessToken } = useAuth();
  const hive = useHive();
  const data = hive.data;
  const comb = Math.min(width - 56, 340);
  const shop = () => router.push({ pathname: '/categories', params: { lang: locale } });

  let content;
  if (!accessToken) {
    content = (
      <>
        <Reveal style={styles.comb}>
          <Honeycomb cells={6} filled={2} percent={15} width={comb} />
        </Reveal>
        <PerkMessage body={t('ادخل لحسابك لنعدّ طلباتك ونعبّي قرص العسل تبعك.', 'Sign in and we will count your orders and fill your comb.')} icon="hexagon-multiple-outline" testID="hive-guest" title={t('كل طلب بيقرّبك من هدية', 'Every order brings a gift closer')}>
          <PerkButton icon="login" label={t('تسجيل الدخول', 'Sign in')} onPress={() => router.push({ pathname: '/login', params: { lang: locale } })} testID="hive-login" />
        </PerkMessage>
      </>
    );
  } else if (hive.isPending) {
    content = <ActivityIndicator color={colors.primary} size="large" style={{ marginTop: 120 }} />;
  } else if (!data) {
    content = (
      <PerkMessage body={t('تأكد من الإنترنت وجرّب مرة ثانية.', 'Check your connection and try again.')} icon="wifi-off" testID="hive-error" title={t('ما قدرنا نفتح خليتك', 'We could not open your hive')}>
        <PerkButton busy={hive.isRefetching} icon="refresh" label={t('جرّب مرة ثانية', 'Try again')} onPress={() => void hive.refetch()} testID="hive-retry" />
      </PerkMessage>
    );
  } else if (!data.enabled) {
    content = (
      <PerkMessage body={t('أسعارك الخاصة ظاهرة على كل المنتجات، وهي أوفر من مكافأة الخلية.', 'Your trade prices already show on every product and save more than this reward.')} icon="briefcase-check-outline" testID="hive-business" title={t('حسابك التجاري إله أسعاره', 'Your business account has its own prices')}>
        <PerkButton icon="shopping-outline" label={t('تسوّق بأسعارك', 'Shop at your prices')} onPress={shop} testID="hive-shop" />
      </PerkMessage>
    );
  } else {
    const ready = data.ready;
    content = (
      <>
        <Reveal style={styles.comb}>
          <Honeycomb
            cells={data.cells}
            filled={data.filled}
            labels={[...data.orders].reverse().map((order) => order.reference)}
            percent={ready?.percent ?? data.percent}
            width={comb}
          />
          {ready ? <Confetti /> : null}
        </Reveal>

        <Reveal index={1} style={[styles.headline, ready ? styles.ready : { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.title, { color: ready ? '#ffd361' : colors.foreground, writingDirection: writing }]} testID="hive-title">
            {ready
              ? t(`خصم ${ready.percent}% صار جاهز!`, `Your ${ready.percent}% is ready!`)
              : t(`باقي ${ordersText(data.ordersLeft, 'ar')} ويكتمل القرص`, `${ordersText(data.ordersLeft, 'en')} to complete the comb`)}
          </Text>
          <Text style={[styles.body, { color: ready ? '#ffefcc' : colors.mutedForeground, writingDirection: writing }]}>
            {ready
              ? t('بينحسب لحاله على طلبك الجاي من التطبيق. ما في كود تكتبه.', 'It is applied to your next order in the app. No code to type.')
              : data.onTheWay > 0
                ? t('عندك طلب بالطريق، بس يوصلك بتتعبّى خلية جديدة.', 'An order is on its way. A new cell fills when it arrives.')
                : t('الخلايا بتتعبّى لما يوصلك الطلب.', 'Cells fill when an order reaches you.')}
          </Text>
          <PerkButton
            icon={ready ? 'gift-open-outline' : 'shopping-outline'}
            label={ready ? t('استعمل الخصم هلأ', 'Use it now') : t('عبّي خلية جديدة', 'Fill the next cell')}
            onPress={shop}
            testID="hive-shop"
          />
        </Reveal>

        <Reveal index={2}>
          <Steps cells={data.cells} percent={data.percent} />
        </Reveal>

        {data.rewards.length > 0 ? (
          <Reveal index={3} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {data.rewards.map((reward) => (
              <View key={reward.id} style={[styles.step, { flexDirection: row }]}>
                <MaterialCommunityIcons color={reward.usedInOrder ? colors.mutedForeground : colors.primary} name={reward.usedInOrder ? 'check-circle' : 'crown'} size={22} />
                <Text style={[styles.stepText, { color: colors.foreground, textAlign: t('right', 'left') as 'right' | 'left', writingDirection: writing }]}>
                  {t(`خصم ${reward.percent}%`, `${reward.percent}% off`)}
                </Text>
                <Text style={[styles.used, { color: reward.usedInOrder ? colors.mutedForeground : colors.link }]}>
                  {reward.usedInOrder ? t(`استعملته بالطلب ${reward.usedInOrder.replace('#', '')}`, `Used in order ${reward.usedInOrder}`) : t('جاهز', 'Ready')}
                </Text>
              </View>
            ))}
          </Reveal>
        ) : null}
      </>
    );
  }

  return (
    <PerkScreen onRefresh={accessToken ? () => void hive.refetch() : undefined} refreshing={hive.isRefetching} testID="hive" title={t('خليتي', 'My hive')}>
      {content}
    </PerkScreen>
  );
}

const styles = StyleSheet.create({
  comb: { alignItems: 'center', justifyContent: 'center', paddingVertical: 6 },
  headline: { borderRadius: 28, borderWidth: StyleSheet.hairlineWidth, padding: 20, gap: 6 },
  ready: { backgroundColor: '#3a1a06', borderColor: '#f2a516' },
  title: { fontFamily: 'ElMessiri_700Bold', fontSize: 22, lineHeight: 36, textAlign: 'center' },
  body: { fontFamily: 'Cairo_400Regular', fontSize: 14, lineHeight: 24, textAlign: 'center', marginBottom: 10 },
  card: { borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, padding: 16, gap: 14 },
  step: { alignItems: 'center', gap: 12 },
  stepIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  stepText: { flex: 1, fontFamily: 'Cairo_500Medium', fontSize: 13, lineHeight: 23 },
  stepNumber: { fontFamily: 'ElMessiri_700Bold', fontSize: 24, lineHeight: 34 },
  used: { fontFamily: 'Cairo_600SemiBold', fontSize: 12, lineHeight: 20 },
});
