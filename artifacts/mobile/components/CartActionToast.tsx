import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';

export type CartFeedbackKind = 'success' | 'error';

export type CartFeedback = {
  id: number;
  kind: CartFeedbackKind;
  message: string;
};

export function useCartFeedback() {
  const [feedback, setFeedback] = useState<CartFeedback | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextIdRef = useRef(0);

  const clearCartFeedback = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    setFeedback(null);
  }, []);

  const showCartFeedback = useCallback(
    (message: string, kind: CartFeedbackKind) => {
      if (timerRef.current) clearTimeout(timerRef.current);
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
}: {
  feedback: CartFeedback | null;
  locale: 'ar' | 'en';
}) {
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  if (!feedback) return null;

  const bottomInset =
    Platform.OS === 'web' ? Math.max(insets.bottom, 34) : insets.bottom;

  return (
    <View pointerEvents="box-none" style={styles.host}>
      <View
        accessibilityLiveRegion={feedback.kind === 'error' ? 'assertive' : 'polite'}
        accessibilityRole="alert"
        style={[
          styles.toast,
          {
            bottom: bottomInset + 84,
            backgroundColor: colors.card,
            borderColor: colors.border,
            flexDirection: locale === 'ar' ? 'row-reverse' : 'row',
          },
        ]}
        testID="cart-action-toast"
      >
        <MaterialCommunityIcons
          name={
            feedback.kind === 'success'
              ? 'check-circle-outline'
              : 'alert-circle-outline'
          }
          size={20}
          color={colors.foreground}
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
          {feedback.message}
        </Text>
      </View>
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
  message: {
    flex: 1,
    fontFamily: 'Inter_500Medium',
    fontSize: 13,
    lineHeight: 19,
  },
});
