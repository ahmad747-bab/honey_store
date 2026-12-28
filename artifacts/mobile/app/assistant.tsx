import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  getListMyOrdersQueryKey,
  useCancelOrder,
  useGetCurrentUser,
} from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ActionsBlock,
  CartBlock,
  CompareBlock,
  OrderBlock,
  ProductsBlock,
} from '@/components/assistant/AssistantBlocks';
import { AssistantIcon } from '@/components/AssistantIcon';
import { CartActionToast, useCartFeedback } from '@/components/CartActionToast';
import { HoneycombBackground } from '@/components/HoneycombBackground';
import { useColors } from '@/hooks/useColors';
import {
  askAssistant,
  type AssistantAction,
  type AssistantBlock,
  type AssistantMessage,
  type AssistantPick,
} from '@/lib/assistant';
import { cartActionMessage, cartAddSuccessMessage, cartFeedbackKind } from '@/lib/cart-errors';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useAuth } from '@/providers/AuthProvider';
import { useCart } from '@/providers/CartProvider';

const HISTORY_KEY = 'honeyflow.assistant.v1';
const KEEP_MESSAGES = 30;

const suggestions = [
  { ar: '🔥 شو العروض هلأ؟', en: '🔥 What offers do you have?' },
  { ar: '🎯 ساعدني اختار عسل', en: '🎯 Help me choose a honey' },
  { ar: '⚖️ قارن بين السدر والجبلي', en: '⚖️ Compare Sidr and mountain honey' },
  { ar: '📦 وين صار طلبي؟', en: '📦 Where is my order?' },
  { ar: '🚚 كيف التوصيل؟', en: '🚚 How does delivery work?' },
];

let lastId = 0;
const newId = () => `${Date.now()}-${++lastId}`;

function TypingDots() {
  const colors = useColors();
  const [value] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(value, { toValue: 3, duration: 1100, useNativeDriver: Platform.OS !== 'web' }),
    );
    loop.start();
    return () => loop.stop();
  }, [value]);
  return (
    <View style={styles.dots} testID="assistant-typing">
      {[0, 1, 2].map((dot) => (
        <Animated.View
          key={dot}
          style={[
            styles.dot,
            {
              backgroundColor: colors.primary,
              opacity: value.interpolate({
                inputRange: [dot - 0.5, dot + 0.5, dot + 1.5],
                outputRange: [0.25, 1, 0.25],
                extrapolate: 'clamp',
              }),
            },
          ]}
        />
      ))}
    </View>
  );
}

export default function AssistantScreen() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { locale } = useAppPreferences();
  const isArabic = locale === 'ar';
  const t = (ar: string, en: string) => (isArabic ? ar : en);
  const row = isArabic ? 'row-reverse' : 'row';
  const writing = isArabic ? 'rtl' : 'ltr';
  const { accessToken } = useAuth();
  const user = useGetCurrentUser({ query: { enabled: Boolean(accessToken), retry: false } }).data?.user;
  const cart = useCart();
  const cancelOrder = useCancelOrder();
  const queryClient = useQueryClient();
  const toast = useCartFeedback();
  const scroller = useRef<ScrollViewInstance>(null);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [ready, setReady] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const asked = useRef<string | null>(null);

  useEffect(() => {
    void AsyncStorage.getItem(HISTORY_KEY)
      .then((saved) => setMessages(saved ? (JSON.parse(saved) as AssistantMessage[]) : []))
      .catch(() => undefined)
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (!ready) return;
    void AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(messages.slice(-KEEP_MESSAGES))).catch(
      () => undefined,
    );
  }, [messages, ready]);

  const say = (text: string, blocks?: AssistantBlock[]) =>
    setMessages((current) => [...current, { id: newId(), role: 'bot', text, blocks }]);

  const addToCart = async (productId: string, quantity: number) => {
    try {
      const action = await cart.addProduct(productId, quantity);
      toast.showCartFeedback(cartAddSuccessMessage(action, locale), 'success');
      return true;
    } catch (error) {
      toast.showCartFeedback(cartActionMessage(error, locale), cartFeedbackKind(error));
      return false;
    }
  };

  /** The assistant can change a quantity ("make it three"): apply it to the real cart. */
  const applyCartChanges = async (blocks: AssistantBlock[]) => {
    for (const block of blocks) {
      if (block.type !== 'cart_set') continue;
      const inCart = cart.items.some((item) => item.productId === block.productId);
      try {
        if (block.quantity < 1) await cart.removeProduct(block.productId);
        else if (inCart) await cart.setQuantity(block.productId, block.quantity, true);
        else await cart.addProduct(block.productId, block.quantity);
      } catch (error) {
        toast.showCartFeedback(cartActionMessage(error, locale), cartFeedbackKind(error));
      }
    }
  };

  const send = async (text: string, pick?: AssistantPick) => {
    const message = text.trim();
    if (!message || busy) return;
    const history = messages
      .filter((entry) => !entry.failed && entry.text)
      .slice(-12)
      .map((entry) => ({ role: entry.role, text: entry.text.slice(0, 4000) }));
    setDraft('');
    setBusy(true);
    setMessages((current) => [...current, { id: newId(), role: 'user', text: message }]);
    try {
      const answer = await askAssistant({
        message,
        history,
        pick,
        locale,
        cart: accessToken
          ? []
          : cart.items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
      });
      say(answer.reply, answer.blocks);
      await applyCartChanges(answer.blocks);
    } catch {
      setMessages((current) => [
        ...current,
        {
          id: newId(),
          role: 'bot',
          failed: true,
          text: t('ما قدرت أوصل للمتجر. تأكد من الإنترنت وجرّب مرة ثانية.', 'I could not reach the store. Check your internet and try again.'),
          blocks: [
            {
              type: 'actions',
              items: [{ type: 'ask', labelAr: '🔄 جرّب مرة ثانية', labelEn: '🔄 Try again', text: message, textEn: message, pick }],
            },
          ],
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  // Opened with a ready question, e.g. from the QR scanner.
  useEffect(() => {
    if (!ready || !q || asked.current === q) return;
    asked.current = q;
    router.setParams({ q: undefined });
    void send(q);
  });

  const openScreen = (screen: string, orderId?: string) => {
    const account = (section: string, extra: Record<string, string> = {}) => ({
      pathname: '/account',
      params: { section, ...extra },
    });
    const listing = (categorySlug: string) => ({
      pathname: '/product-listing',
      params: { lang: locale, categorySlug },
    });
    const targets: Record<string, unknown> = {
      cart: '/cart',
      checkout: accessToken
        ? '/checkout'
        : { pathname: '/login', params: { lang: locale, returnTo: 'checkout' } },
      honey: listing('honey'),
      hive: listing('hive-products'),
      orders: account('orders'),
      order: account('order', { orderId: orderId ?? '' }),
      addresses: account('addresses'),
      offers: '/offers',
      account: account('profile'),
      about: account('about'),
      home: '/home',
      register: { pathname: '/register', params: { lang: locale } },
      login: { pathname: '/login', params: { lang: locale } },
    };
    if (targets[screen]) router.push(targets[screen] as never);
  };

  const run = async (action: AssistantAction, message: AssistantMessage): Promise<boolean> => {
    switch (action.type) {
      case 'ask':
        void send(t(action.text, action.textEn), action.pick);
        return true;
      case 'screen':
        openScreen(action.screen, action.orderId);
        return true;
      case 'link':
        void Linking.openURL(action.url);
        return true;
      case 'add_all': {
        const products = (message.blocks ?? []).flatMap((block) =>
          block.type === 'products' ? block.items : [],
        );
        for (const product of products) {
          if (!(await addToCart(product.productId, product.quantity))) return false;
        }
        return true;
      }
      case 'clear_cart':
      case 'remove_from_cart': {
        const ids =
          action.type === 'clear_cart' ? cart.items.map((item) => item.productId) : [action.productId];
        try {
          for (const id of ids) await cart.removeProduct(id);
          say(
            action.type === 'clear_cart'
              ? t('🗑️ صارت سلتك فاضية.', '🗑️ Your cart is empty now.')
              : t('🗑️ حذفته من السلة.', '🗑️ Removed it from your cart.'),
          );
          return true;
        } catch (error) {
          toast.showCartFeedback(cartActionMessage(error, locale), cartFeedbackKind(error));
          return false;
        }
      }
      case 'cancel_order':
        try {
          const cancelled = await cancelOrder.mutateAsync({ orderId: action.orderId });
          void queryClient.invalidateQueries({ queryKey: getListMyOrdersQueryKey() });
          say([t('✅ تم إلغاء الطلب.', '✅ The order was cancelled.'), t(cancelled.paymentNoteAr ?? '', cancelled.paymentNoteEn ?? '')].filter(Boolean).join('\n'));
          return true;
        } catch {
          say(
            t('ما قدرت ألغي الطلب. ممكن يكون صار بالتجهيز، جرّب من صفحة الطلب.', 'I could not cancel it. It may already be in preparation; try from the order page.'),
            [{ type: 'actions', items: [{ type: 'screen', screen: 'order', orderId: action.orderId, labelAr: '📦 صفحة الطلب', labelEn: '📦 Order page' }] }],
          );
          return false;
        }
    }
  };

  const renderBlock = (block: AssistantBlock, message: AssistantMessage, index: number) => {
    const key = `${message.id}-${index}`;
    switch (block.type) {
      case 'products':
        return (
          <ProductsBlock
            block={block}
            key={key}
            locale={locale}
            onAdd={addToCart}
            onOpen={(_, size) =>
              router.push({
                pathname: '/home',
                params: { lang: locale, productId: size.productId, productSlug: size.slug },
              })
            }
          />
        );
      case 'order':
        return (
          <OrderBlock
            block={block}
            key={key}
            locale={locale}
            onTrack={(orderId) =>
              router.push({ pathname: '/order-tracking', params: { orderId, lang: locale } })
            }
          />
        );
      case 'cart':
        return <CartBlock block={block} key={key} locale={locale} />;
      case 'compare':
        return <CompareBlock block={block} key={key} locale={locale} />;
      case 'actions':
        return (
          <ActionsBlock
            disabled={busy}
            items={block.items}
            key={key}
            locale={locale}
            onRun={(action) => run(action, message)}
          />
        );
      default:
        return null;
    }
  };

  const scrollDown = useCallback(() => scroller.current?.scrollToEnd({ animated: true }), []);
  const topInset = Platform.OS === 'web' ? 12 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 14 : Math.max(insets.bottom, 10);
  const firstName = user?.fullName?.trim().split(/\s+/)[0];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <HoneycombBackground />
      <View style={[styles.header, { paddingTop: topInset + 8, flexDirection: row }]}>
        <Pressable
          accessibilityLabel={t('رجوع', 'Back')}
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))}
          style={styles.headerButton}
          testID="assistant-back"
        >
          <MaterialCommunityIcons name={isArabic ? 'arrow-right' : 'arrow-left'} size={23} color="#ffefcc" />
        </Pressable>
        <View style={styles.badge}>
          <AssistantIcon onGold size={30} />
        </View>
        <View style={{ flex: 1, alignItems: isArabic ? 'flex-end' : 'flex-start' }}>
          <Text style={styles.title}>{t('مساعد عسل إسراء', 'Esraa Honey assistant')}</Text>
          <Text style={styles.subtitle}>
            {busy
              ? t('عم يكتب…', 'Typing…')
              : t('بيعرف المنتجات والأسعار وطلباتك', 'Knows products, prices and your orders')}
          </Text>
        </View>
        {messages.length > 0 ? (
          <Pressable
            accessibilityLabel={t('محادثة جديدة', 'New chat')}
            accessibilityRole="button"
            disabled={busy}
            hitSlop={8}
            onPress={() => setMessages([])}
            style={styles.headerButton}
            testID="assistant-clear"
          >
            <MaterialCommunityIcons name="message-plus-outline" size={21} color="#ffefcc" />
          </Pressable>
        ) : null}
      </View>

      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.messages}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={scrollDown}
          ref={scroller}
          showsVerticalScrollIndicator={false}
          style={{ flex: 1 }}
        >
          {ready && messages.length === 0 ? (
            <View style={styles.welcome}>
              <View style={[styles.welcomeBee, { backgroundColor: colors.secondary, borderColor: colors.primary }]}>
                <AssistantIcon size={58} />
              </View>
              <Text style={[styles.welcomeTitle, { color: colors.foreground }]}>
                {firstName
                  ? t(`أهلا ${firstName}! 🍯`, `Hello ${firstName}! 🍯`)
                  : t('أهلا وسهلا! 🍯', 'Welcome! 🍯')}
              </Text>
              <Text style={[styles.welcomeText, { color: colors.mutedForeground }]}>
                {t(
                  'اسألني عن أي عسل، وبضيفلك ياه للسلة أو بتتبّع طلبك من هون.',
                  'Ask me about any honey. I can add it to your cart or track your order.',
                )}
              </Text>
              <View style={styles.suggestions}>
                {suggestions.map((item) => (
                  <Pressable
                    accessibilityRole="button"
                    key={item.en}
                    onPress={() => void send(t(item.ar, item.en).replace(/^\S+\s/, ''))}
                    style={({ pressed }) => [
                      styles.suggestion,
                      { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.8 : 1 },
                    ]}
                    testID="assistant-suggestion"
                  >
                    <Text style={[styles.suggestionText, { color: colors.foreground, writingDirection: writing }]}>
                      {t(item.ar, item.en)}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          {messages.map((message) => {
            const mine = message.role === 'user';
            // My messages sit at the end of the reading direction, like any chat app.
            const atRight = mine !== isArabic;
            return (
              <View key={message.id} style={styles.message}>
                {message.text ? (
                  <View
                    style={[
                      styles.bubble,
                      {
                        alignSelf: atRight ? 'flex-end' : 'flex-start',
                        backgroundColor: mine ? colors.primary : colors.card,
                        borderColor: mine ? colors.primary : message.failed ? colors.destructive : colors.border,
                        [atRight ? 'borderBottomRightRadius' : 'borderBottomLeftRadius']: 5,
                      },
                    ]}
                  >
                    <Text
                      selectable
                      style={[
                        styles.bubbleText,
                        {
                          color: mine ? colors.primaryForeground : colors.foreground,
                          textAlign: isArabic ? 'right' : 'left',
                          writingDirection: writing,
                        },
                      ]}
                    >
                      {message.text.replace(/\*\*(.+?)\*\*/g, '$1')}
                    </Text>
                  </View>
                ) : null}
                {(message.blocks ?? []).map((block, index) => renderBlock(block, message, index))}
              </View>
            );
          })}
          {busy ? (
            <View
              style={[
                styles.bubble,
                {
                  alignSelf: isArabic ? 'flex-end' : 'flex-start',
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                },
              ]}
            >
              <TypingDots />
            </View>
          ) : null}
        </ScrollView>

        <View
          style={[
            styles.composer,
            { backgroundColor: colors.card, borderTopColor: colors.border, flexDirection: row, paddingBottom: bottomInset },
          ]}
        >
          <TextInput
            maxLength={1000}
            multiline
            onChangeText={setDraft}
            onKeyPress={(event) => {
              const native = event.nativeEvent as { key: string; shiftKey?: boolean };
              if (Platform.OS === 'web' && native.key === 'Enter' && !native.shiftKey) {
                event.preventDefault();
                void send(draft);
              }
            }}
            placeholder={t('اكتب سؤالك…', 'Type your question…')}
            placeholderTextColor={colors.mutedForeground}
            style={[
              styles.input,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
                color: colors.foreground,
                textAlign: isArabic ? 'right' : 'left',
                writingDirection: writing,
              },
            ]}
            testID="assistant-input"
            value={draft}
          />
          <Pressable
            accessibilityLabel={t('إرسال', 'Send')}
            accessibilityRole="button"
            disabled={busy || !draft.trim()}
            onPress={() => void send(draft)}
            style={[
              styles.send,
              { backgroundColor: colors.primary, opacity: busy || !draft.trim() ? 0.45 : 1 },
            ]}
            testID="assistant-send"
          >
            <MaterialCommunityIcons
              name="send"
              size={21}
              color={colors.primaryForeground}
              style={{ transform: [{ scaleX: isArabic ? -1 : 1 }] }}
            />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
      <CartActionToast
        feedback={toast.feedback}
        locale={locale}
        onDismiss={toast.clearCartFeedback}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { backgroundColor: '#3a1a06', alignItems: 'center', gap: 11, paddingHorizontal: 14, paddingBottom: 12, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  headerButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  badge: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#e2920c', alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: 'ElMessiri_700Bold', fontSize: 17, lineHeight: 26, color: '#ffd361' },
  subtitle: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 17, color: '#ffefcc' },
  messages: { padding: 14, paddingBottom: 20, gap: 14, flexGrow: 1 },
  message: { gap: 9 },
  bubble: { maxWidth: '86%', borderRadius: 20, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 9 },
  bubbleText: { fontFamily: 'Cairo_500Medium', fontSize: 14, lineHeight: 24 },
  dots: { flexDirection: 'row', gap: 5, paddingVertical: 7, paddingHorizontal: 3 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  welcome: { alignItems: 'center', paddingTop: 26, gap: 8 },
  welcomeBee: { width: 92, height: 92, borderRadius: 46, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  welcomeTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 23, lineHeight: 36 },
  welcomeText: { fontFamily: 'Cairo_400Regular', fontSize: 13, lineHeight: 22, textAlign: 'center', maxWidth: 300 },
  suggestions: { alignSelf: 'stretch', gap: 9, marginTop: 14 },
  suggestion: { borderRadius: 16, borderWidth: 1, paddingVertical: 11, paddingHorizontal: 16, alignItems: 'center' },
  suggestionText: { fontFamily: 'Cairo_600SemiBold', fontSize: 13, lineHeight: 22 },
  composer: { alignItems: 'flex-end', gap: 9, paddingHorizontal: 12, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth },
  input: { flex: 1, minHeight: 44, maxHeight: 120, borderRadius: 22, borderWidth: 1, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10, fontFamily: 'Cairo_400Regular', fontSize: 14, lineHeight: 22 },
  send: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
