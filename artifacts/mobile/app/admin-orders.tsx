import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Card, Choices, Facts, Fold, LinkButton, Pill, Row, T, Thumb, type Tone } from '@/components/admin/AdminKit';
import { AdminList, type Act } from '@/components/admin/AdminList';
import { useColors } from '@/hooks/useColors';
import { count, money, type OrderFile, type OrderRow, type Payment } from '@/lib/admin';

const STATUS: Record<string, Tone> = { pending: 'amber', preparing: 'clay', out_for_delivery: 'teal', delivered: 'green', cancelled: 'red' };
const NEXT: Record<string, string> = { preparing: 'بلّش التجهيز', out_for_delivery: 'سلّمه للمندوب', delivered: 'وصل للزبون' };
const PAY: Record<Payment, [string, Tone]> = { cash: ['عند الاستلام', 'plain'], waiting: ['الدفعة ناطرة', 'amber'], paid: ['مدفوع', 'green'], refunded: ['مسترد', 'red'], failed: ['بلا دفع', 'plain'] };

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
        {order.late ? <Pill icon="clock-alert-outline" label="متأخر" tone="red" /> : null}
        {order.payment !== 'cash' && order.payment !== 'failed' ? <Pill label={PAY[order.payment][0]} tone={PAY[order.payment][1]} /> : null}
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

function OrderDetails({ order, act, busy }: { order: OrderFile; act: Act; busy: boolean }) {
  const [courier, setCourier] = useState<number | null>(order.courierId);
  const [reason, setReason] = useState<string | null>(null);
  const couriers = order.couriers.map((c) => ({ value: c.id, label: c.name, hint: `معه ${c.open}` }));
  const owes = order.payment === 'waiting' && order.open;
  const handover = order.next === 'out_for_delivery';
  const advance = (paid = false) => act(`orders/${order.id}/advance`, { from: order.status, paid, ...(handover ? { courier } : {}) });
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

      {order.next ? (
        <Card>
          {handover ? (
            <>
              <T weight="bold">مين المندوب؟</T>
              {couriers.length ? <Choices onChange={setCourier} options={couriers} testID="courier" value={courier} /> : <T size={12} soft>ما في مندوبين لسا. ضيفهم من لوحة الموقع.</T>}
            </>
          ) : null}
          {owes && order.next === 'preparing' ? (
            <>
              <Row gap={10} style={{ alignItems: 'flex-start' }}>
                <MaterialCommunityIcons color="#b3261e" name="alert-circle-outline" size={24} />
                <View style={{ flex: 1 }} testID="order-owes">
                  <T size={15} weight="bold">دفعة شام كاش ما تأكدت لسا</T>
                  <T size={12.5} soft>{`شيّك إذا وصلك ${money(order.total)} ليرة من ${order.name} قبل ما تبلّش التجهيز.`}</T>
                </View>
              </Row>
              <Button busy={busy} icon="cash-check" label="وصلت الدفعة، بلّش التجهيز" onPress={() => void advance(true)} testID="order-advance-paid" />
              <Button disabled={busy} kind="quiet" label="بلّش التجهيز والدفعة بعدين" onPress={() => void advance()} testID="order-advance" />
            </>
          ) : (
            <Button busy={busy} disabled={handover && courier === null} icon="check-bold" label={NEXT[order.next] ?? 'الخطوة التالية'} onPress={() => void advance()} testID="order-advance" />
          )}
          {owes && order.next !== 'preparing' ? <Button disabled={busy} icon="cash-check" kind="quiet" label="وصلت دفعة شام كاش" onPress={() => void act(`orders/${order.id}/payment`)} testID="order-payment" /> : null}
        </Card>
      ) : null}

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
        <Facts rows={[['خصم خليتي', order.discount > 0 ? `${money(order.discount)} ليرة` : null], ['الدفع', order.payment === 'cash' ? order.method : `${order.method}، ${PAY[order.payment][0]}`]]} />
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
          {order.payment === 'paid' ? <T size={12} soft>{`الزبون دافع ${money(order.total)} ليرة. رجّعله المبلغ قبل الإلغاء.`}</T> : null}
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
        { key: 'late', label: 'متأخرة', alert: true },
        { key: 'unpaid', label: 'دفعات ناطرة', alert: true },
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
