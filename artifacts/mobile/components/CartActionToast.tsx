import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import type { CartFeedbackKind } from '@/lib/cart-errors';

export type { CartFeedbackKind } from '@/lib/cart-errors';

export type CartFeedback = {
  id: number;
  kind: CartFeedbackKind;
  message: string;
};

export function useCartFeedback() {
  const [feedback, setFeedback] = useState<CartFeedback | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextIdRef = useRef(0);
  const lastMessageRef = useRef<{ message: string; kind: CartFeedbackKind; time: number } | null>(null);

  const clearCartFeedback = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    lastMessageRef.current = null;
    setFeedback(null);
  }, []);

  const showCartFeedback = useCallback(
    (message: string, kind: CartFeedbackKind) => {
      const lastMessage = lastMessageRef.current;
      const now = Date.now();
      if (
        lastMessage?.message === message &&
        lastMessage.kind === kind &&
        now - lastMessage.time < 900
      ) {
        return;
      }
      if (timerRef.current) clearTimeout(timerRef.current);
      lastMessageRef.current = { message, kind, time: now };
      const next = { id: ++nextIdRef.current, kind, message };
      setFeedback(next);
      timerRef.current = setTimeout(() => {
        setFeedback((current) => (current?.id === next.id ? null : current));
        timerRef.current = null;
      }, 2800);
    },
    [],
  );

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  return { feedback, showCartFeedback, clearCartFeedback };
}

export function CartActionToast({
  feedback,
  locale,
  onDismiss,
}: {
  feedback: CartFeedback | null;
  locale: 'ar' | 'en';
  onDismiss?: () => void;
}) {
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const [visibleFeedback, setVisibleFeedback] =
    useState<CartFeedback | null>(feedback);
  const displayedRef = useRef<CartFeedback | null>(feedback);
  const opacity = useRef(new Animated.Value(feedback ? 1 : 0)).current;
  const translateY = useRef(new Animated.Value(feedback ? 0 : 8)).current;

  useEffect(() => {
    opacity.stopAnimation();
    translateY.stopAnimation();
    if (feedback) {
      displayedRef.current = feedback;
      setVisibleFeedback(feedback);
      opacity.setValue(0);
      translateY.setValue(8);
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(translateY, {
          toValue: 0,
          duration: 180,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]).start();
      return;
    }
    if (!displayedRef.current) return;
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 0,
        duration: 160,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(translateY, {
        toValue: 6,
        duration: 160,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start(({ finished }) => {
      if (finished && !feedback) {
        displayedRef.current = null;
        setVisibleFeedback(null);
      }
    });
  }, [feedback?.id, opacity, translateY]);

  if (!visibleFeedback) return null;

  const bottomInset =
    Platform.OS === 'web' ? Math.max(insets.bottom, 34) : insets.bottom;
  const icon =
    visibleFeedback.kind === 'success'
      ? 'check-circle-outline'
      : visibleFeedback.kind === 'warning'
        ? 'alert-outline'
        : visibleFeedback.kind === 'info'
          ? 'information-outline'
          : 'alert-circle-outline';
  const tone =
    visibleFeedback.kind === 'success'
      ? colors.successForeground
      : visibleFeedback.kind === 'warning'
        ? colors.primary
        : visibleFeedback.kind === 'error'
          ? colors.destructive
          : colors.foreground;
  const dismissLabel = locale === 'ar' ? 'إغلاق الرسالة' : 'Dismiss message';

  return (
    <View pointerEvents="box-none" style={styles.host}>
      <Animated.View
        accessibilityLiveRegion={
          visibleFeedback.kind === 'error' ||
          visibleFeedback.kind === 'warning'
            ? 'assertive'
            : 'polite'
        }
        accessibilityRole={
          visibleFeedback.kind === 'error' ||
          visibleFeedback.kind === 'warning'
            ? 'alert'
            : 'status'
        }
        style={[
          styles.toast,
          {
            opacity,
            transform: [{ translateY }],
          },
          {
            bottom: bottomInset + 84,
            backgroundColor: colors.card,
            borderColor: tone,
            flexDirection: locale === 'ar' ? 'row-reverse' : 'row',
          },
        ]}
        testID="cart-action-toast"
      >
        <MaterialCommunityIcons
          name={icon}
          size={20}
          color={tone}
        />
        <Text
          style={[
            styles.message,
            {
              color: colors.foreground,
              textAlign: locale === 'ar' ? 'right' : 'left',
              writingDirection: locale === 'ar' ? 'rtl' : 'ltr',
            },
          ]}
        >
          {visibleFeedback.message}
        </Text>
        {onDismiss ? (
          <Pressable
            accessibilityLabel={dismissLabel}
            accessibilityRole="button"
            hitSlop={8}
            onPress={onDismiss}
            style={styles.dismissButton}
            testID="cart-toast-dismiss"
          >
            <MaterialCommunityIcons
              name="close"
              size={17}
              color={colors.mutedForeground}
            />
          </Pressable>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 1000,
    elevation: 12,
  },
  toast: {
    position: 'absolute',
    left: 16,
    right: 16,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 15,
    shadowColor: '#3A2818',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
  },
  dismissButton: {
    minWidth: 30,
    minHeight: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: {
    flex: 1,
    fontFamily: 'Inter_500Medium',
    fontSize: 13,
    lineHeight: 19,
  },
});
