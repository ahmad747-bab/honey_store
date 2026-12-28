import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Card, Choices, Facts, Fold, LinkButton, Pill, Row, T, Thumb, type Tone } from '@/components/admin/AdminKit';
import { AdminList, type Act } from '@/components/admin/AdminList';
import { useColors } from '@/hooks/useColors';
import { count, money, type OrderFile, type OrderRow, type Payment } from '@/lib/admin';

const STATUS: Record<string, Tone> = { pending: 'amber', preparing: 'clay', out_for_delivery: 'teal', delivered: 'green', cancelled: 'red' };
const NEXT: Record<string, string> = { preparing: 'بلّش التجهيز', out_for_delivery: 'سلّمه للمندوب', delivered: 'وصل للزبون' };
const PAY: Record<Payment, [string, Tone]> = { cash: ['عند الاستلام', 'plain'], waiting: ['الدفعة ناطرة', 'amber'], paid: ['مدفوع', 'green'], refunded: ['رجعت مصاريه', 'plain'], failed: ['بلا دفع', 'plain'] };
const REFUND: Record<'owed' | 'check', string> = { owed: 'لازم ترجع مصاريه', check: 'قال إنه حوّل، شيّك حسابك' };

function OrderLine({ order }: { order: OrderRow }) {
  return (
    <View style={{ gap: 5 }}>
      <Row>
        <T size={13} soft weight="bold">{`#${order.id}`}</T>
        <T numberOfLines={1} size={14.5} style={{ flex: 1 }} weight="bold">{order.name}</T>
        <T size={15} weight="bold">{money(order.total)}</T>
      </Row>
      <Row gap={6} style={{ flexWrap: 'wrap' }}>
        <Pill label={order.arrived ? 'المندوب عالباب' : order.label} tone={STATUS[order.status]} />
        {order.failed ? <Pill icon="alert-circle-outline" label="ما قدر يسلّمه" tone="red" /> : order.late ? <Pill icon="clock-alert-outline" label="متأخر" tone="red" /> : null}
        {order.refund ? <Pill icon="cash-refund" label={REFUND[order.refund]} tone="amber" />
          : order.payment !== 'cash' && order.payment !== 'failed' ? <Pill label={order.sent ? 'حوّل، بدها تأكيد' : PAY[order.payment][0]} tone={PAY[order.payment][1]} /> : null}
        {order.type ? <Pill label={order.type} /> : null}
      </Row>
      <T numberOfLines={1} size={12} soft>
        {[order.city, count(order.pieces, 'قطعة', 'قطعتين', 'قطع'), order.when, order.courier].filter(Boolean).join('، ')}
      </T>
    </View>
  );
}

function Steps({ steps }: { steps: OrderFile['steps'] }) {
  const colors = useColors();
  return (
    <Row gap={0} style={{ alignItems: 'flex-start' }}>
      {steps.map((step, i) => (
        <View key={step.label} style={{ flex: 1, alignItems: 'center' }}>
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', width: '100%' }}>
            <View style={{ flex: 1, height: 3, backgroundColor: i === 0 ? 'transparent' : step.done ? '#f9b021' : colors.border }} />
            <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: step.done ? '#f9b021' : colors.muted }}>
              {step.done ? <MaterialCommunityIcons color="#3a1a06" name="check-bold" size={13} /> : null}
            </View>
            <View style={{ flex: 1, height: 3, backgroundColor: i === steps.length - 1 ? 'transparent' : steps[i + 1].done ? '#f9b021' : colors.border }} />
          </View>
          <T size={11.5} soft={!step.done} style={{ textAlign: 'center' }} weight={step.done ? 'bold' : 'regular'}>{step.label}</T>
          {step.time ? <T size={9} soft style={{ textAlign: 'center' }}>{step.time}</T> : null}
        </View>
      ))}
    </Row>
  );
}

/** What the customer sent about the transfer, to compare with the store's own account. */
function Transfer({ order, transfer, act, busy }: { order: OrderFile; transfer: NonNullable<OrderFile['transfer']>; act: Act; busy: boolean }) {
  if (transfer.state === 'again') return <Card testID="order-transfer"><T size={13}>ما لقيت تحويله. خبّرناه، وناطرين يبعته من جديد.</T></Card>;
  return (
    <Card testID="order-transfer">
      <Row style={{ justifyContent: 'space-between' }}>
        <T size={15} weight="bold">الزبون حوّل شام كاش</T>
        <T size={11} soft>{transfer.when}</T>
      </Row>
      {transfer.number ? <Facts rows={[['رقم العملية', transfer.number]]} /> : null}
      {transfer.receipt?.image ? <Image accessibilityLabel="صورة التحويل" contentFit="contain" source={{ uri: transfer.receipt.url, headers: { 'ngrok-skip-browser-warning': '1' } }} style={{ width: '100%', height: 220, borderRadius: 14 }} /> : null}
      {transfer.receipt ? <LinkButton icon="open-in-new" label="افتح صورة التحويل" testID="order-receipt" url={transfer.receipt.url} /> : null}
      {order.sent && order.status !== 'cancelled' ? <Button disabled={busy} icon="alert-circle-outline" kind="danger" label="ما لقيت التحويل، خبّر الزبون" onPress={() => void act(`orders/${order.id}/payment/not-found`)} testID="order-payment-missing" /> : null}
    </Card>
  );
}

/** A cancelled order whose money is with the store, or may be. */
function Refund({ order, act, busy }: { order: OrderFile; act: Act; busy: boolean }) {
  const owed = order.refund === 'owed';
  const amount = `${money(order.total)} ليرة`;
  return (
    <Card testID="order-refund">
      <Row gap={10} style={{ alignItems: 'flex-start' }}>
        <MaterialCommunityIcons color="#b3261e" name="cash-refund" size={24} />
        <View style={{ flex: 1 }}>
          <T size={15} weight="bold">{owed ? `رجّع ${amount} لـ${order.name}` : `شيّك إذا وصلك ${amount} من ${order.name}`}</T>
          <T size={12.5} soft>{owed ? 'الطلب انلغى بعد ما اندفع. رجّعله المبلغ من تطبيق شام كاش، وبعدها اكبس الزر ليوصله خبر.' : 'قال إنه حوّل، وانلغى الطلب قبل ما تتأكد الدفعة. إذا وصل المبلغ رجّعله ياه.'}</T>
        </View>
      </Row>
      <Button busy={busy} icon="check-bold" label={owed ? 'رجّعت المبلغ' : 'وصل ورجّعته'} onPress={() => void act(`orders/${order.id}/refund`)} testID="order-refunded" />
      {owed ? null : <Button disabled={busy} kind="danger" label="ما وصل شي، خبّر الزبون" onPress={() => void act(`orders/${order.id}/payment/not-found`)} testID="order-nothing-came" />}
    </Card>
  );
}

function OrderDetails({ order, act, busy }: { order: OrderFile; act: Act; busy: boolean }) {
  const [courier, setCourier] = useState<number | null>(order.courierId);
  const [reason, setReason] = useState<string | null>(null);
  const couriers = order.couriers.map((c) => ({ value: c.id, label: c.name, hint: `معه ${c.open}` }));
  const owes = order.payment === 'waiting' && order.status !== 'cancelled';
  const handover = order.next === 'out_for_delivery';
  const asksPayment = owes && (handover || order.next === 'preparing');   // before it is prepared, and before it leaves the store
  const label = NEXT[order.next ?? ''] ?? 'الخطوة التالية';
  const advance = (answer: { paid?: true; unpaid?: true } = {}) => act(`orders/${order.id}/advance`, { from: order.status, ...answer, ...(handover ? { courier } : {}) });
  return (
    <>
      <View style={{ gap: 5 }}>
        <Row>
          <T size={21} style={{ flex: 1 }} weight="title">{`الطلب #${order.id}`}</T>
          {order.late ? <Pill icon="clock-alert-outline" label="متأخر" tone="red" /> : null}
          <Pill label={order.arrived ? 'المندوب عالباب' : order.label} tone={STATUS[order.status]} />
        </Row>
      </View>
      {order.status !== 'cancelled' ? <Steps steps={order.steps} /> : null}

      {order.refund ? <Refund act={act} busy={busy} order={order} /> : null}
      {order.transfer ? <Transfer act={act} busy={busy} order={order} transfer={order.transfer} /> : null}

      {order.failed ? (
        <Card testID="order-failed">
          <Row gap={10} style={{ alignItems: 'flex-start' }}>
            <MaterialCommunityIcons color="#b3261e" name="alert-circle-outline" size={24} />
            <View style={{ flex: 1 }}>
              <T size={15} weight="bold">{`${order.courier} ما قدر يسلّمه`}</T>
              <T size={13}>{[order.failed.reason, order.failed.note].filter(Boolean).join('، ')}</T>
              <T size={12} soft>{`${order.failed.time}. احكي مع الزبون، وبعدها قرّر.`}</T>
            </View>
          </Row>
          <Button busy={busy} icon="moped-outline" label={`خلّي ${order.courier} يجرّب مرة تانية`} onPress={() => void act(`orders/${order.id}/courier`, { courier: order.courierId })} testID="order-try-again" />
        </Card>
      ) : null}

      {order.next ? (
        <Card>
          {handover ? (
            <>
              <T weight="bold">مين المندوب؟</T>
              {couriers.length ? <Choices onChange={setCourier} options={couriers} testID="courier" value={courier} /> : <T size={12} soft>ما في مندوبين لسا. ضيفهم من لوحة الموقع.</T>}
            </>
          ) : null}
          {asksPayment ? (
            <>
              <Row gap={10} style={{ alignItems: 'flex-start' }}>
                <MaterialCommunityIcons color="#b3261e" name="alert-circle-outline" size={24} />
                <View style={{ flex: 1 }} testID="order-owes">
                  <T size={15} weight="bold">{order.sent ? 'تأكد من التحويل بحسابك' : 'دفعة شام كاش ما تأكدت لسا'}</T>
                  <T size={12.5} soft>{`شيّك إذا وصلك ${money(order.total)} ليرة من ${order.name} قبل ما ${handover ? 'يطلع الطلب من المتجر، لأنه المندوب ما بياخد منه كاش' : 'تبلّش التجهيز'}.`}</T>
                </View>
              </Row>
              <Button busy={busy} disabled={handover && courier === null} icon="cash-check" label={`وصلت الدفعة، ${label}`} onPress={() => void advance({ paid: true })} testID="order-advance-paid" />
              <Button disabled={busy || (handover && courier === null)} kind="quiet" label={`${label} والدفعة بعدين`} onPress={() => void advance({ unpaid: true })} testID="order-advance" />
            </>
          ) : (
            <Button busy={busy} disabled={handover && courier === null} icon="check-bold" kind={order.failed ? 'quiet' : undefined} label={label} onPress={() => void advance()} testID="order-advance" />
          )}
        </Card>
      ) : null}
      {owes && !asksPayment ? <Button disabled={busy} icon="cash-check" kind="quiet" label="وصلت دفعة شام كاش" onPress={() => void act(`orders/${order.id}/payment`)} testID="order-payment" /> : null}

      <Card>
        <Row>
          <T size={15} style={{ flexShrink: 1 }} weight="bold">{order.name}</T>
          {order.type ? <Pill label={order.type} /> : null}
          <T size={11} soft style={{ flex: 1, textAlign: 'left' }}>{order.nth === 1 ? 'أول طلب إله' : `طلبه رقم ${order.nth}`}</T>
        </Row>
        {order.address ? <T>{order.address}</T> : null}
        {order.details ? <T size={12} soft>{order.details}</T> : null}
        {order.notes ? <T size={12}>{`ملاحظة الزبون: ${order.notes}`}</T> : null}
        <Row style={{ flexWrap: 'wrap' }}>
          {order.phone ? <LinkButton icon="phone" label={order.phone} testID="order-call" url={`tel:${order.phone}`} /> : null}
          {order.whatsapp ? <LinkButton icon="whatsapp" label="واتساب" testID="order-whatsapp" url={order.whatsapp} /> : null}
          {order.map ? <LinkButton icon="map-marker" label="الخريطة" testID="order-map" url={order.map} /> : null}
        </Row>
      </Card>

      <Card>
        {order.lines.map((line, i) => (
          <Row gap={10} key={`${line.name}-${i}`}>
            <Thumb size={44} uri={line.image} />
            <View style={{ flex: 1 }}>
              <T numberOfLines={1} weight="bold">{line.name}</T>
              <T size={12} soft>{`${line.size} × ${line.qty}`}</T>
            </View>
            <T weight="bold">{money(line.sum)}</T>
          </Row>
        ))}
        <Facts rows={[['خصم خليتي', order.discount > 0 ? `${money(order.discount)} ليرة` : null], ['التوصيل', order.deliveryFee == null ? null : order.deliveryFee > 0 ? `${money(order.deliveryFee)} ليرة` : 'مجاني'], ['الدفع', order.payment === 'cash' ? order.method : `${order.method}، ${order.refund ? REFUND[order.refund] : PAY[order.payment][0]}`]]} />
        <Row style={{ justifyContent: 'space-between' }}>
          <T size={15} weight="bold">الإجمالي</T>
          <T size={18} weight="bold">{`${money(order.total)} ليرة`}</T>
        </Row>
      </Card>

      {order.status === 'out_for_delivery' && couriers.length ? (
        <Fold icon="moped-outline" testID="order-courier-open" title={`المندوب: ${order.courier ?? 'ما في'}`}>
          <Choices onChange={setCourier} options={couriers} testID="courier" value={courier} />
          <Button busy={busy} disabled={courier === null || courier === order.courierId} kind="quiet" label="بدّل المندوب" onPress={() => void act(`orders/${order.id}/courier`, { courier })} testID="order-courier-save" />
        </Fold>
      ) : null}

      <Fold icon="history" testID="order-history" title="سجل الطلب">
        {order.events.map((event, i) => (
          <View key={`${event.label}-${i}`}>
            <T size={13} weight="semi">{event.label}</T>
            <T size={11.5} soft>{[`${event.by}، ${event.time}`, event.reason].filter(Boolean).join('، ')}</T>
          </View>
        ))}
      </Fold>

      {order.open ? (
        <Fold danger icon="close-circle-outline" testID="order-cancel-open" title="إلغاء الطلب">
          <T size={12} soft>شو السبب؟</T>
          <Choices onChange={setReason} options={order.reasons.map((value) => ({ value, label: value }))} testID="reason" value={reason} />
          {order.payment === 'paid' ? <T size={12} soft>{`الزبون دافع ${money(order.total)} ليرة. بعد الإلغاء رجّعله المبلغ، واكبس «رجّعت المبلغ» ليوصله خبر.`}</T>
            : order.sent ? <T size={12} soft>الزبون قال إنه حوّل. بعد الإلغاء شيّك حسابك: إذا وصل المبلغ رجّعله ياه.</T> : null}
          <Button busy={busy} disabled={reason === null} kind="danger" label="ألغِ الطلب ورجّع الكمية للمخزون" onPress={() => void act(`orders/${order.id}/cancel`, { from: order.status, reason })} testID="order-cancel" />
        </Fold>
      ) : null}
    </>
  );
}

export default function AdminOrdersScreen() {
  return (
    <AdminList<OrderRow, OrderFile>
      empty={{ icon: 'package-variant-closed', title: 'ما في طلبات هون', body: 'أول ما يصير في شي بهالتصنيف بيظهر لحاله.' }}
      file={(order, { act, busy }) => <OrderDetails act={act} busy={busy} key={`${order.status}-${order.courierId}`} order={order} />}
      filters={[
        { key: 'all', label: 'الكل' },
        { key: 'failed', label: 'ما تسلّمت', alert: true },
        { key: 'late', label: 'متأخرة', alert: true },
        { key: 'unpaid', label: 'دفعات ناطرة', alert: true },
        { key: 'refund', label: 'لازم ترجع مصاريها', alert: true },
        { key: 'pending', label: 'جديدة' },
        { key: 'preparing', label: 'عم تتجهز' },
        { key: 'out_for_delivery', label: 'مع المندوب' },
        { key: 'delivered', label: 'وصلت' },
        { key: 'cancelled', label: 'ملغية' },
      ]}
      hint="رقم الطلب أو الاسم أو الهاتف"
      row={(order) => <OrderLine order={order} />}
      section="orders"
      title="الطلبات"
    />
  );
}
