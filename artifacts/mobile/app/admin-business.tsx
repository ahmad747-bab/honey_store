import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Button, Card, Choices, Facts, Field, Fold, LinkButton, Pill, Row, T, useTone, type Tone } from '@/components/admin/AdminKit';
import { AdminList, type Act } from '@/components/admin/AdminList';
import { useColors } from '@/hooks/useColors';
import { count, money, type BusinessFile, type BusinessRow, type BusinessState, type Decision } from '@/lib/admin';

const STATE: Record<BusinessState, Tone> = { pending: 'amber', info: 'blue', approved: 'green', rejected: 'red' };

function BusinessLine({ account }: { account: BusinessRow }) {
  return (
    <View style={{ gap: 4 }}>
      <Row>
        <T numberOfLines={1} size={14.5} style={{ flex: 1 }} weight="bold">{account.business}</T>
        <Pill label={account.stateText} tone={STATE[account.state]} />
      </Row>
      <T numberOfLines={1} size={12} soft>{[account.type, account.person, account.when].join('، ')}</T>
    </View>
  );
}

function BusinessDetails({ account, act, busy }: { account: BusinessFile; act: Act; busy: boolean }) {
  const colors = useColors();
  const tone = useTone();
  const [checked, setChecked] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [more, setMore] = useState('');
  const [ask, setAsk] = useState(account.number ? (account.license ? '' : 'ابعتلنا صورة واضحة عن الرخصة.') : `ابعتلنا ${account.label} وصورة واضحة عن الرخصة.`);
  const [withdraw, setWithdraw] = useState('');
  const can = (what: Decision) => account.can.includes(what);
  const decide = (decision: Decision, note?: string) => void act(`business/${account.id}/decide`, { decision, seen: account.seen, note });
  const { license, orders, effect } = account;
  return (
    <>
      <Row>
        <T size={20} style={{ flex: 1 }} weight="title">{account.business}</T>
        <Pill label={account.stateText} tone={STATE[account.state]} />
      </Row>
      {account.note && account.state !== 'approved' ? <T>{`${account.state === 'info' ? 'طلبت منه' : 'السبب الظاهر عنده'}: ${account.note}`}</T> : null}

      <Card style={{ borderColor: colors.primary, borderWidth: 1.5, gap: 2 }}>
        <T size={12} soft>{account.label}</T>
        <T color={account.number ? undefined : colors.destructive} selectable size={22} weight="bold">{account.number ?? 'ما كتبه'}</T>
      </Card>

      <Card style={{ gap: 8 }}>
        {account.checks.map((check) => {
          const color = tone(check.level === 'ok' ? 'green' : check.level === 'warn' ? 'amber' : 'red')[1];
          return (
            <Row key={check.text} style={{ alignItems: 'flex-start' }}>
              <MaterialCommunityIcons color={color} name={check.level === 'ok' ? 'check-circle' : 'alert-circle'} size={19} style={{ marginTop: 2 }} />
              <T style={{ flex: 1 }} weight={check.level === 'ok' ? 'regular' : 'semi'}>{check.text}</T>
            </Row>
          );
        })}
      </Card>

      {license ? (
        <Pressable accessibilityLabel="افتح الرخصة بصفحة كاملة" accessibilityRole="link" onPress={() => void Linking.openURL(license.url).catch(() => undefined)} testID="business-license">
          <Card style={{ alignItems: 'center' }}>
            {license.image ? <Image contentFit="contain" source={{ uri: license.url }} style={{ width: '100%', height: 190, borderRadius: 12, backgroundColor: colors.muted }} /> : <MaterialCommunityIcons color={colors.link} name="file-document-outline" size={44} />}
            <T color={colors.link} size={12} weight="bold">افتح الرخصة بصفحة كاملة</T>
          </Card>
        </Pressable>
      ) : null}

      <Card>
        <Row>
          <T size={15} style={{ flexShrink: 1 }} weight="bold">{account.person}</T>
          <Pill label={account.type} />
        </Row>
        <Facts
          rows={[
            ['النشاط', account.activity],
            ['البريد', account.email + (account.verified ? ' (مؤكَّد)' : '')],
            ['العنوان', account.address],
            ['معلومات', account.extra],
            ['سجّل', `${account.joined}، من ${account.source}`],
            ['طلباته', orders.count ? `${count(orders.count, 'طلب', 'طلبين', 'طلبات')} بـ ${money(orders.total)} ليرة` : 'ما طلب لسا'],
            ['آخر طلب', orders.last],
          ]}
        />
        <Row style={{ flexWrap: 'wrap' }}>
          {account.phone ? <LinkButton icon="phone" label={account.phone} testID="business-call" url={`tel:${account.phone}`} /> : null}
          {account.whatsapp ? <LinkButton icon="whatsapp" label="واتساب" testID="business-whatsapp" url={account.whatsapp} /> : null}
        </Row>
      </Card>

      <Card style={{ backgroundColor: colors.secondary, gap: 2 }}>
        <T color={colors.secondaryForeground} weight="bold">{`${account.state === 'approved' ? 'خصمه هلأ' : 'إذا وافقت، بياخد خصم'} ${effect.percent}% على كل المنتجات.`}</T>
        {effect.sample ? <T color={colors.secondaryForeground} size={12}>{`مثال: ${effect.sample.name} بـ ${money(effect.sample.to)} بدل ${money(effect.sample.from)} ليرة.`}</T> : null}
      </Card>

      {can('approve') ? (
        <Card>
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} onPress={() => setChecked((value) => !value)} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 9, minHeight: 40 }} testID="business-checked">
            <MaterialCommunityIcons color={checked ? colors.link : colors.mutedForeground} name={checked ? 'checkbox-marked' : 'checkbox-blank-outline'} size={24} />
            <T style={{ flex: 1 }} weight="semi">{account.number ? `راجعت ${account.label} وتأكدت منه` : 'موافق بلا رقم رسمي، على مسؤوليتي'}</T>
          </Pressable>
          <Button busy={busy} disabled={!checked} icon="check-decagram" label="اعتمد الحساب" onPress={() => decide('approve')} testID="business-approve" />
        </Card>
      ) : null}
      {can('ask') ? (
        <Fold icon="message-question-outline" testID="business-ask-open" title="اطلب منه معلومة">
          <Field label="شو ناقص؟ رسالتك بتظهر بحسابه" maxLength={500} multiline onChangeText={setAsk} testID="business-ask-note" value={ask} />
          <Button busy={busy} disabled={ask.trim().length < 2} kind="quiet" label="ابعت الطلب" onPress={() => decide('ask', ask.trim())} testID="business-ask" />
        </Fold>
      ) : null}
      {can('reject') ? (
        <Fold danger icon="close-circle-outline" testID="business-reject-open" title="ما بدي أعتمده">
          <T size={12} soft>شو السبب؟ بيظهر عنده</T>
          <Choices onChange={setReason} options={account.reasons.map((value) => ({ value, label: value }))} testID="reason" value={reason} />
          <Field label="توضيح إضافي (اختياري)" maxLength={400} multiline onChangeText={setMore} testID="business-reject-note" value={more} />
          <Button busy={busy} disabled={reason === null} kind="danger" label="ارفض الطلب" onPress={() => decide('reject', [reason, more.trim()].filter(Boolean).join('. '))} testID="business-reject" />
        </Fold>
      ) : null}
      {can('withdraw') ? (
        <Fold danger icon="undo-variant" testID="business-withdraw-open" title="سحب الاعتماد">
          <Field label="ليش عم تسحبه؟ السبب بيظهر عنده" maxLength={500} multiline onChangeText={setWithdraw} testID="business-withdraw-note" value={withdraw} />
          <Button busy={busy} disabled={withdraw.trim().length < 2} kind="danger" label="اسحب الاعتماد ورجّع أسعاره عادية" onPress={() => decide('withdraw', withdraw.trim())} testID="business-withdraw" />
        </Fold>
      ) : null}
      <Fold icon="history" testID="business-history" title="سجل الحساب">
        {account.history.map((line, i) => (
          <View key={`${line.at}-${i}`}>
            <T weight="semi">{line.text}</T>
            <T size={11.5} soft>{[line.at, line.note].filter(Boolean).join('، ')}</T>
          </View>
        ))}
      </Fold>
    </>
  );
}

export default function AdminBusinessScreen() {
  return (
    <AdminList<BusinessRow, BusinessFile>
      empty={{ icon: 'store-check-outline', title: 'ما في حسابات هون', body: 'لما يسجّل تاجر أو صيدلي بيظهر لحاله.' }}
      file={(account, { act, busy }) => <BusinessDetails account={account} act={act} busy={busy} key={account.seen} />}
      filters={[
        { key: 'all', label: 'الكل' },
        { key: 'pending', label: 'بانتظار القرار' },
        { key: 'info', label: 'ناطرين رده' },
        { key: 'approved', label: 'معتمد' },
        { key: 'rejected', label: 'غير معتمد' },
      ]}
      hint="الاسم أو الهاتف أو الرقم الرسمي"
      row={(account) => <BusinessLine account={account} />}
      section="business"
      title="التجار والصيادلة"
    />
  );
}
