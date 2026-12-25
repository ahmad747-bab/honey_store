import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { pickDocument, type BusinessDocument, type DocumentProblem } from '@/lib/business-document';

const PROBLEMS: Record<DocumentProblem, [string, string]> = {
  type: ['الملف لازم يكون صورة JPG أو PNG أو ملف PDF.', 'The file must be a JPG or PNG photo, or a PDF.'],
  size: ['حجم الملف أكبر من 10 ميغابايت.', 'The file is larger than 10 MB.'],
  camera: ['اسمح للتطبيق بالكاميرا من إعدادات الموبايل، أو اختار صورة من المعرض.', 'Allow the camera in your phone settings, or choose a photo.'],
  open: ['ما قدرنا نفتح الملفات. جرّب مرة تانية.', 'Could not open your files. Try again.'],
};

/** Commercial register or pharmacy licence: take a photo, choose one, or attach a PDF. */
export function DocumentField({ label, hint, value, hasSaved, error, onChange, isArabic }: {
  label: string;
  hint: string;
  value: BusinessDocument | null;
  hasSaved: boolean;
  error?: string;
  onChange: (document: BusinessDocument | null) => void;
  isArabic: boolean;
}) {
  const colors = useOnboardingColors();
  const [problem, setProblem] = useState<DocumentProblem | null>(null);
  const [busy, setBusy] = useState(false);
  const t = (ar: string, en: string) => (isArabic ? ar : en);
  const row = isArabic ? 'row-reverse' : 'row';
  const text = { textAlign: isArabic ? 'right' : 'left', writingDirection: isArabic ? 'rtl' : 'ltr' } as const;
  const message = problem ? t(...PROBLEMS[problem]) : error;

  const pick = async (from: 'camera' | 'photos' | 'files') => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const document = await pickDocument(from);
      if (document) onChange(document);
    } catch (reason) {
      setProblem(typeof reason === 'string' && reason in PROBLEMS ? (reason as DocumentProblem) : 'open');
    } finally {
      setBusy(false);
    }
  };

  // On the web the browser itself offers the camera, the photo library and files.
  const sources = Platform.OS === 'web'
    ? [{ from: 'files' as const, icon: 'camera-plus-outline' as const, label: t('صوّر أو اختار ملف', 'Take a photo or choose a file') }]
    : [
        { from: 'camera' as const, icon: 'camera-outline' as const, label: t('صوّر', 'Camera') },
        { from: 'photos' as const, icon: 'image-outline' as const, label: t('من الصور', 'Photos') },
        { from: 'files' as const, icon: 'file-pdf-box' as const, label: 'PDF' },
      ];

  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: colors.foreground }, text]}>{label}</Text>
      <View style={[styles.box, { backgroundColor: colors.background, borderColor: message ? colors.destructive : value ? colors.primary : colors.border, borderStyle: value ? 'solid' : 'dashed' }]}>
        {value ? (
          <View style={[styles.chosen, { flexDirection: row }]} testID="pro-document-chosen">
            {value.mimeType.startsWith('image/') ? (
              <Image contentFit="cover" source={{ uri: value.uri }} style={[styles.thumb, { backgroundColor: colors.secondary }]} />
            ) : (
              <View style={[styles.thumb, styles.center, { backgroundColor: colors.secondary }]}>
                <MaterialCommunityIcons color={colors.foreground} name="file-pdf-box" size={28} />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={[styles.name, { color: colors.foreground }, text]}>{value.name}</Text>
              <Text style={[styles.hint, { color: colors.mutedForeground }, text]}>{t('جاهز للإرسال مع الطلب', 'Ready to send with your request')}</Text>
            </View>
            <Pressable accessibilityLabel={t('شيل الملف', 'Remove file')} accessibilityRole="button" hitSlop={8} onPress={() => onChange(null)} style={styles.remove} testID="pro-document-remove">
              <MaterialCommunityIcons color={colors.destructive} name="close" size={20} />
            </Pressable>
          </View>
        ) : (
          <>
            <View style={[styles.sources, { flexDirection: row }]}>
              {sources.map((source) => (
                <Pressable accessibilityRole="button" disabled={busy} key={source.from} onPress={() => void pick(source.from)} style={[styles.source, { backgroundColor: colors.accent, flexDirection: row, opacity: busy ? 0.6 : 1 }]} testID={`pro-document-${source.from}`}>
                  <MaterialCommunityIcons color={colors.foreground} name={source.icon} size={19} />
                  <Text style={[styles.sourceText, { color: colors.foreground }]}>{source.label}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={[styles.hint, { color: colors.mutedForeground }, text]}>{hasSaved ? t('عندنا نسخة منك. اختار صورة جديدة بس إذا بدك تبدّلها.', 'We already have a copy. Choose a new one only to replace it.') : hint}</Text>
          </>
        )}
      </View>
      {message ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.destructive }, text]}>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 5 },
  label: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  box: { borderRadius: 13, borderWidth: 1, padding: 10, gap: 8 },
  sources: { gap: 8 },
  source: { flex: 1, minHeight: 44, borderRadius: 11, alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 8 },
  sourceText: { fontFamily: 'Cairo_700Bold', fontSize: 12.5 },
  chosen: { alignItems: 'center', gap: 10 },
  thumb: { width: 56, height: 56, borderRadius: 10 },
  center: { alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: 'Cairo_600SemiBold', fontSize: 13 },
  hint: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 17 },
  remove: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  error: { fontFamily: 'Cairo_500Medium', fontSize: 11 },
});
