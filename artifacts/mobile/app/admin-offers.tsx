import { useState } from 'react';
import { View } from 'react-native';
import { Button, Card, Facts, Pill, Row, T, Thumb, Trio, type Tone } from '@/components/admin/AdminKit';
import { AdminList, type Act } from '@/components/admin/AdminList';
import { useColors } from '@/hooks/useColors';
import { count, money, type OfferFile, type OfferRow } from '@/lib/admin';

const KIND: Record<OfferRow['kind'], Tone> = { royal: 'dark', season: 'green', timed: 'plain', permanent: 'blue' };
const kindText = (offer: OfferRow) => (offer.title ? `موسم: ${offer.title}` : `العرض ${offer.label}`);

function OfferLine({ offer }: { offer: OfferRow }) {
  const colors = useColors();
  return (
    <Row gap={11}>
      <Thumb size={54} uri={offer.image} />
      <View style={{ flex: 1, gap: 3 }}>
        <Row>
          <T numberOfLines={1} size={14.5} style={{ flex: 1 }} weight="bold">{offer.name}</T>
          <T color={colors.link} size={16} style={{ writingDirection: 'ltr' }} weight="bold">{offer.discount}</T>
        </Row>
        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          <Pill label={kindText(offer)} tone={KIND[offer.kind]} />
          {offer.last ? <Pill icon="timer-sand" label={offer.time} tone="red" /> : <T size={12} soft>{offer.time}</T>}
        </Row>
        <T size={12} soft>{offer.result.count ? `انباع ${count(offer.result.count, 'قطعة', 'قطعتين', 'قطع')}، ${offer.result.profit < 0 ? 'خسارة' : 'ربح'} ${money(Math.abs(offer.result.profit))} ليرة` : 'ما انباع منه لسا'}</T>
      </View>
    </Row>
  );
}

function OfferDetails({ offer, act, busy }: { offer: OfferFile; act: Act; busy: boolean }) {
  const [sure, setSure] = useState(false);
  const stop = (season: boolean) => void act(`offers/${offer.id}/stop`, { season });
  return (
    <>
      <Row gap={12}>
        <Thumb size={64} uri={offer.image} />
        <View style={{ flex: 1, gap: 3 }}>
          <T size={19} weight="title">{offer.name}</T>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            <Pill label={kindText(offer)} tone={KIND[offer.kind]} />
            <Pill label={`حسم ${offer.discount.replace(/^[−-]/, '')}`} tone="amber" />
          </Row>
        </View>
      </Row>
      <Card><Facts rows={[['على', offer.size], ['الوقت', offer.time], ['بلّش', offer.from], ['بيخلص', offer.to ?? 'لحتى توقفه']]} /></Card>
      <Trio
        items={[
          { label: 'انباع بالعرض', value: String(offer.result.count) },
          { label: 'المبيعات', value: money(offer.result.sales) },
          { label: offer.result.profit < 0 ? 'الخسارة' : 'الربح', value: money(Math.abs(offer.result.profit)), tone: offer.result.profit < 0 ? 'bad' : 'good' },
        ]}
      />
      <Card>
        <T weight="bold">ربح القطعة قبل العرض وبعده</T>
        {offer.sizes.map((size) => (
          <Row key={size.size} style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <T weight="semi">{size.size}</T>
              <T size={11.5} soft>{`${money(size.price)} بدل ${money(size.base)} ليرة`}</T>
            </View>
            <T size={12.5} soft>{money(size.before)}</T>
            <T size={12} soft>صار</T>
            <Pill label={money(size.after)} tone={size.after < 0 ? 'red' : 'green'} />
          </Row>
        ))}
        {offer.sizes.some((size) => size.estimated) ? <T size={11} soft>الكلفة تقديرية لحد ما توصل أول توريدة.</T> : null}
      </Card>
      {offer.state === 'done' ? (
        offer.canRestart ? <Button busy={busy} icon="play" label="رجّعه يشتغل" onPress={() => void act(`offers/${offer.id}/restart`)} testID="offer-restart" /> : <T size={12} soft style={{ textAlign: 'center' }}>خلص وقته. لتعمل عرض متله، من لوحة الموقع.</T>
      ) : sure ? (
        <Card>
          <T weight="bold">متأكد؟ السعر بيرجع عادي فوراً.</T>
          <Button busy={busy} kind="danger" label="إي، أوقف العرض" onPress={() => stop(false)} testID="offer-stop" />
          {offer.mates ? <Button disabled={busy} kind="danger" label={`أوقف الموسم كله (${count(offer.mates + 1, 'منتج', 'منتجين', 'منتجات')})`} onPress={() => stop(true)} testID="offer-stop-season" /> : null}
          <Button disabled={busy} kind="quiet" label="لا، خليه" onPress={() => setSure(false)} testID="offer-keep" />
        </Card>
      ) : (
        <Button icon="stop-circle-outline" kind="danger" label="أوقف العرض" onPress={() => setSure(true)} testID="offer-stop-open" />
      )}
    </>
  );
}

export default function AdminOffersScreen() {
  return (
    <AdminList<OfferRow, OfferFile>
      empty={{ icon: 'tag-heart-outline', title: 'ما في عروض هون', body: 'العروض الجديدة مع حاسبة الربح من لوحة الموقع.' }}
      file={(offer, { act, busy }) => <OfferDetails act={act} busy={busy} key={offer.state} offer={offer} />}
      filters={[
        { key: 'running', label: 'شغّالة' },
        { key: 'coming', label: 'جاية' },
        { key: 'done', label: 'خالصة' },
      ]}
      row={(offer) => <OfferLine offer={offer} />}
      section="offers"
      title="العروض"
    />
  );
}
