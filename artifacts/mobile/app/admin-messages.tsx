import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Card, Field, LinkButton, Pill, Row, T } from '@/components/admin/AdminKit';
import { AdminList, type Act } from '@/components/admin/AdminList';
import { useColors } from '@/hooks/useColors';
import type { MessageFile, MessageRow } from '@/lib/admin';

function MessageLine({ message }: { message: MessageRow }) {
  return (
    <View style={{ gap: 3 }}>
      <Row>
        <T numberOfLines={1} size={14.5} style={{ flex: 1 }} weight="bold">{message.subject}</T>
        <Pill label={message.type} tone={message.state === 'new' ? 'amber' : 'plain'} />
      </Row>
      <T numberOfLines={1} size={12} soft>{`${message.name}، ${message.when}`}</T>
    </View>
  );
}

function MessageDetails({ message, act, busy, close }: { message: MessageFile; act: Act; busy: boolean; close: () => void }) {
  const colors = useColors();
  const [reply, setReply] = useState('');
  const done = message.state === 'done';
  return (
    <>
      <View>
        <T size={19} weight="title">{message.subject}</T>
        <T size={12} soft>{[message.name, message.type, message.when].join('، ')}</T>
      </View>
      <Card style={{ alignSelf: 'flex-end', maxWidth: '94%', borderTopRightRadius: 6 }}>
        <T selectable size={14}>{message.text}</T>
      </Card>
      {message.reply ? (
        <Card style={{ alignSelf: 'flex-start', maxWidth: '94%', borderTopLeftRadius: 6, backgroundColor: colors.secondary }}>
          <T color={colors.secondaryForeground} selectable size={14}>{message.reply}</T>
          <T color={colors.secondaryForeground} size={11}>{`ردّك، ${message.replied ?? ''}`}</T>
        </Card>
      ) : null}
      <Row style={{ flexWrap: 'wrap' }}>
        {message.phone ? <LinkButton icon="phone" label={message.phone} testID="message-call" url={`tel:${message.phone}`} /> : null}
        {message.whatsapp ? <LinkButton icon="whatsapp" label="واتساب" testID="message-whatsapp" url={message.whatsapp} /> : null}
        <LinkButton icon="email-outline" label="بريد" testID="message-mail" url={message.mail} />
      </Row>
      {message.order ? (
        <Button
          icon="package-variant-closed"
          kind="quiet"
          label={`افتح الطلب #${message.order}`}
          onPress={() => {
            close();
            router.push({ pathname: '/admin-orders', params: { order: String(message.order) } } as never);
          }}
          testID="message-order"
        />
      ) : null}
      <Card>
        <Field label={message.reply ? 'رد جديد بدل القديم' : 'ردّك'} maxLength={1000} multiline onChangeText={setReply} placeholder="اكتب ردّك هون" testID="message-reply" value={reply} />
        <T size={11.5} soft>{message.hasApp ? 'بيوصله إشعار بحسابه بالتطبيق.' : 'ما عنده حساب: بعد الحفظ ابعتله الرد بالبريد.'}</T>
        <Button
          busy={busy}
          disabled={reply.trim().length < 2}
          icon="send"
          label={message.hasApp ? 'ابعت الرد' : 'احفظ الرد'}
          onPress={() => void act(`messages/${message.id}/reply`, { reply: reply.trim() }).then((ok) => (ok ? setReply('') : undefined))}
          testID="message-send"
        />
      </Card>
      <Button disabled={busy} icon={done ? 'email-mark-as-unread' : 'check'} kind="quiet" label={done ? 'رجّعها للجديدة' : 'خالصة بلا رد'} onPress={() => void act(`messages/${message.id}/mark`, { state: done ? 'new' : 'done' })} testID="message-mark" />
    </>
  );
}

export default function AdminMessagesScreen() {
  return (
    <AdminList<MessageRow, MessageFile>
      empty={{ icon: 'message-text-outline', title: 'ما في رسايل هون', body: 'رسايل الزباين من الموقع والتطبيق بتوصل لهون.' }}
      file={(message, { act, busy, close }) => <MessageDetails act={act} busy={busy} close={close} message={message} />}
      filters={[
        { key: 'new', label: 'ناطرة رد' },
        { key: 'done', label: 'خالصة' },
      ]}
      row={(message) => <MessageLine message={message} />}
      section="messages"
      title="رسايل الزباين"
    />
  );
}
