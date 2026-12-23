import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useColors } from '@/hooks/useColors';

/** Time left until an offer ends; null once it has ended. */
export function useTimeLeft(endsAt: string | null | undefined) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!endsAt) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [endsAt]);
  if (!endsAt) return null;
  const seconds = Math.floor((new Date(endsAt).getTime() - now) / 1000);
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  return {
    days: Math.floor(seconds / 86400),
    hours: Math.floor((seconds % 86400) / 3600),
    minutes: Math.floor((seconds % 3600) / 60),
    seconds: seconds % 60,
  };
}

/** Four small honey boxes: days, hours, minutes, seconds. */
export function Countdown({
  endsAt,
  locale,
}: {
  endsAt: string | null | undefined;
  locale: 'ar' | 'en';
}) {
  const colors = useColors();
  const left = useTimeLeft(endsAt);
  if (!left) return null;
  const isArabic = locale === 'ar';
  const parts = [
    { value: left.days, label: isArabic ? 'يوم' : 'days' },
    { value: left.hours, label: isArabic ? 'ساعة' : 'hrs' },
    { value: left.minutes, label: isArabic ? 'دقيقة' : 'min' },
    { value: left.seconds, label: isArabic ? 'ثانية' : 'sec' },
  ].slice(left.days > 0 ? 0 : 1);

  return (
    <View
      accessible
      accessibilityLabel={parts.map((part) => `${part.value} ${part.label}`).join(' ')}
      style={[styles.row, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}
    >
      {parts.map((part) => (
        <View key={part.label} style={[styles.box, { backgroundColor: colors.primary }]}>
          <Text style={[styles.value, { color: colors.primaryForeground }]}>
            {String(part.value).padStart(2, '0')}
          </Text>
          <Text style={[styles.label, { color: colors.primaryForeground }]}>{part.label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: 5 },
  box: { minWidth: 38, paddingHorizontal: 5, paddingVertical: 3, borderRadius: 9, alignItems: 'center' },
  value: { fontFamily: 'Cairo_700Bold', fontSize: 14, lineHeight: 20 },
  label: { fontFamily: 'Cairo_500Medium', fontSize: 8, lineHeight: 12 },
});
