import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { createElement } from 'react';
import {
  getGetAccountQueryKey,
  getGetPharmacistLicenseQueryKey,
  useGetAccount,
  useGetPharmacistLicense,
} from '@workspace/api-client-react';
import * as DocumentPicker from 'expo-document-picker';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useAuth } from '@/providers/AuthProvider';

function getApiBaseUrl(): string {
  const configured =
    process.env.EXPO_PUBLIC_API_URL?.trim() ||
    (process.env.EXPO_PUBLIC_DOMAIN
      ? `https://${process.env.EXPO_PUBLIC_DOMAIN}`
      : '');
  return configured.replace(/\/$/, '');
}

const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/png'] as const;

type PickedFile = {
  uri: string;
  name: string;
  mimeType: string;
  size: number | null;
  file?: File;
};

function formatFileSize(bytes: number | null, isArabic: boolean): string {
  if (bytes === null || !Number.isFinite(bytes) || bytes <= 0) {
    return isArabic ? 'حجم غير معروف' : 'Unknown size';
  }
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function inferMimeType(name: string, rawMime?: string | null): string {
  const norm = rawMime?.toLowerCase().trim();
  if (norm === 'image/jpg') return 'image/jpeg';
  if (norm && (ALLOWED_TYPES as readonly string[]).includes(norm)) return norm;
  const lower = name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  return norm || 'application/octet-stream';
}

export default function PharmacistLicenseUploadScreen() {
  const { locale } = useAppPreferences();
  const isArabic = locale === 'ar';
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { accessToken, isSessionReady } = useAuth();
  const authenticated = isSessionReady && Boolean(accessToken);

  const accountQuery = useGetAccount({
    query: { enabled: authenticated, retry: false },
  });
  const isPharmacist = accountQuery.data?.user.accountType === 'pharmacist';
  const licenseQuery = useGetPharmacistLicense({
    query: { enabled: authenticated && isPharmacist, retry: false },
  });

  const [picking, setPicking] = useState(false);
  const [selectedFile, setSelectedFile] = useState<PickedFile | null>(null);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const direction = isArabic ? 'row-reverse' : 'row';
  const textAlign = isArabic ? 'right' : 'left';
  const writingDirection = isArabic ? 'rtl' : 'ltr';
  const statusBarTop =
    Platform.OS === 'web'
      ? Math.max(insets.top, 67)
      : Math.max(insets.top, 8);
  const bottomInset =
    Platform.OS === 'web'
      ? Math.max(insets.bottom, 34)
      : Math.max(insets.bottom, 16);

  const maxBytes = licenseQuery.data?.maxFileSizeBytes ?? 5 * 1024 * 1024;
  const maxMb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
  const existingDoc = licenseQuery.data?.document ?? null;
  const approvalStatus = licenseQuery.data?.approvalStatus ?? null;
  const storageConfigured = licenseQuery.data?.storageConfigured ?? true;
  const canUpload = licenseQuery.data?.canUpload ?? false;

  const handlePickDocument = async () => {
    if (picking || uploading) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setPicking(true);

    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/jpeg', 'image/png'],
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (result.canceled || !result.assets?.length) {
        return;
      }

      const asset = result.assets[0];
      const mimeType = inferMimeType(asset.name, asset.mimeType);
      if (!(ALLOWED_TYPES as readonly string[]).includes(mimeType)) {
        setSelectedFile(null);
        setErrorMsg(
          isArabic
            ? 'نوع الملف غير مدعوم. يُسمح فقط بملفات PDF وJPG وPNG.'
            : 'Unsupported file format. Only PDF, JPG, and PNG files are allowed.',
        );
        return;
      }

      const size = typeof asset.size === 'number' ? asset.size : null;
      if (size !== null && size > maxBytes) {
        setSelectedFile(null);
        setErrorMsg(
          isArabic
            ? `حجم الملف يتجاوز الحد الأقصى المسموح به (${maxMb} ميجابايت).`
            : `File size exceeds the maximum allowed limit (${maxMb} MB).`,
        );
        return;
      }

      setSelectedFile({
        uri: asset.uri,
        name: asset.name,
        mimeType,
        size,
        file: (asset as { file?: File }).file,
      });
    } catch {
      setErrorMsg(
        isArabic
          ? 'تعذر فتح منتقي الملفات. حاول مرة أخرى.'
          : 'Could not open the file picker. Please try again.',
      );
    } finally {
      setPicking(false);
    }
  };

  const handleUpload = async () => {
    if (uploading) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!selectedFile) {
      setErrorMsg(
        isArabic
          ? 'يرجى اختيار وثيقة الترخيص أولًا.'
          : 'Please select a license document first.',
      );
      return;
    }

    if (!accessToken) {
      setErrorMsg(
        isArabic ? 'يرجى تسجيل الدخول أولًا.' : 'Please sign in first.',
      );
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      if (Platform.OS === 'web') {
        if (selectedFile.file) {
          formData.append('document', selectedFile.file, selectedFile.name);
        } else {
          const blob = await (await fetch(selectedFile.uri)).blob();
          formData.append('document', blob, selectedFile.name);
        }
      } else {
        formData.append('document', {
          uri: selectedFile.uri,
          name: selectedFile.name,
          type: selectedFile.mimeType,
        } as unknown as Blob);
      }

      const response = await fetch(
        `${getApiBaseUrl()}/api/account/pharmacist-license`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          body: formData,
        },
      );

      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        const serverMessage =
          payload && typeof payload.message === 'string'
            ? payload.message
            : null;
        throw new Error(
          serverMessage ||
            (isArabic
              ? 'تعذر رفع وثيقة الترخيص. حاول مرة أخرى.'
              : 'Could not upload the license document. Please try again.'),
        );
      }

      setSuccessMsg(
        isArabic
          ? 'تم رفع وثيقة الترخيص بنجاح وإرسالها للمراجعة الإدارية.'
          : 'License document uploaded and submitted for administrative review.',
      );

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: getGetPharmacistLicenseQueryKey(),
        }),
        queryClient.invalidateQueries({ queryKey: getGetAccountQueryKey() }),
      ]);

      router.replace({
        pathname: '/account-verification-status',
        params: { lang: locale },
      } as never);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isArabic
            ? 'فشل رفع الوثيقة. يمكنك المحاولة مجددًا.'
            : 'Upload failed. You can retry safely.',
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          {
            borderBottomColor: colors.border,
            paddingTop: statusBarTop,
            flexDirection: direction,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isArabic ? 'رجوع' : 'Back'}
          onPress={() =>
            router.canGoBack()
              ? router.back()
              : router.replace({
                  pathname: '/account',
                  params: { lang: locale },
                } as never)
          }
          style={[
            styles.backButton,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
          testID="license-back"
        >
          <MaterialCommunityIcons
            name={isArabic ? 'arrow-right' : 'arrow-left'}
            size={20}
            color={colors.foreground}
          />
        </Pressable>
        <Text
          accessibilityRole="header"
          style={[styles.headerTitle, { color: colors.foreground }]}
        >
          {isArabic ? 'رفع وثيقة الترخيص' : 'Upload License Document'}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      {!isSessionReady ||
      (authenticated &&
        (accountQuery.isLoading || (isPharmacist && licenseQuery.isLoading))) ? (
        <View style={styles.centerState}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : !authenticated ? (
        <View style={styles.centerState}>
          <View style={[styles.stateCircle, { backgroundColor: colors.accent }]}>
            <MaterialCommunityIcons
              name="account-lock-outline"
              size={32}
              color={colors.foreground}
            />
          </View>
          <Text style={[styles.stateTitle, { color: colors.foreground }]}>
            {isArabic
              ? 'سجّل الدخول بحساب الصيدلي لرفع وثيقة الترخيص'
              : 'Sign in with your pharmacist account to upload your license'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: '/login',
                params: { lang: locale, returnTo: 'account' },
              } as never)
            }
            style={[styles.primaryAction, { backgroundColor: colors.foreground }]}
            testID="license-login"
          >
            <Text style={[styles.primaryActionText, { color: colors.card }]}>
              {isArabic ? 'تسجيل الدخول' : 'Sign in'}
            </Text>
          </Pressable>
        </View>
      ) : !isPharmacist ? (
        <View style={styles.centerState}>
          <View style={[styles.stateCircle, { backgroundColor: colors.accent }]}>
            <MaterialCommunityIcons
              name="shield-alert-outline"
              size={32}
              color={colors.destructive}
            />
          </View>
          <Text style={[styles.stateTitle, { color: colors.foreground }]}>
            {isArabic
              ? 'هذه الصفحة مخصّصة لحسابات الصيادلة فقط'
              : 'This screen is restricted to pharmacist accounts'}
          </Text>
          <Text style={[styles.stateBody, { color: colors.mutedForeground }]}>
            {isArabic
              ? 'يمكنك التقديم على حساب صيدلي من شاشة التسجيل المهني أولًا.'
              : 'Apply for a pharmacist account from Professional Registration first.'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.replace({
                pathname: '/professional-registration',
                params: { lang: locale },
              } as never)
            }
            style={[styles.primaryAction, { backgroundColor: colors.foreground }]}
          >
            <Text style={[styles.primaryActionText, { color: colors.card }]}>
              {isArabic ? 'التسجيل المهني' : 'Professional registration'}
            </Text>
          </Pressable>
        </View>
      ) : approvalStatus === 'approved' ? (
        <View style={styles.centerState}>
          <View style={[styles.stateCircle, { backgroundColor: colors.accent }]}>
            <MaterialCommunityIcons
              name="check-decagram-outline"
              size={34}
              color={colors.successForeground}
            />
          </View>
          <Text style={[styles.stateTitle, { color: colors.foreground }]}>
            {isArabic
              ? 'تم اعتماد حساب الصيدلي بالفعل'
              : 'Your pharmacist account is already approved'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.replace({
                pathname: '/account-verification-status',
                params: { lang: locale },
              } as never)
            }
            style={[styles.primaryAction, { backgroundColor: colors.foreground }]}
          >
            <Text style={[styles.primaryActionText, { color: colors.card }]}>
              {isArabic ? 'عرض حالة الحساب' : 'View verification status'}
            </Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: bottomInset + 24 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Heading + Description matching Stitch screenshot */}
          <View style={styles.intro}>
            <View style={[styles.introHeadingRow, { flexDirection: direction }]}>
              <MaterialCommunityIcons
                name="shield-check-outline"
                size={20}
                color={colors.primary}
              />
              <Text
                style={[
                  styles.introTitle,
                  { color: colors.foreground, textAlign, writingDirection },
                ]}
              >
                {isArabic
                  ? 'التحقق من ترخيص الصيدلي'
                  : 'Pharmacist License Verification'}
              </Text>
            </View>
            <Text
              style={[
                styles.introSubtitle,
                { color: colors.mutedForeground, textAlign, writingDirection },
              ]}
            >
              {isArabic
                ? 'لاعتماد حساب الصيدلية وتفعيل الأسعار المخصّصة لاحقاً، يرجى إرفاق صورة واضحة أو ملف لترخيص مزاولة المهنة.'
                : 'To approve your pharmacy account and unlock professional pricing later, please attach a clear photo or PDF of your pharmacy license.'}
            </Text>
          </View>

          {/* Resubmission notice if previously rejected */}
          {existingDoc?.reviewStatus === 'rejected' ? (
            <View
              style={[
                styles.statusBanner,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.destructive,
                },
              ]}
            >
              <Text
                style={[
                  styles.statusBannerTitle,
                  { color: colors.destructive, textAlign, writingDirection },
                ]}
              >
                {isArabic
                  ? 'مطلوب إعادة رفع وثيقة الترخيص'
                  : 'Document resubmission required'}
              </Text>
              <Text
                style={[
                  styles.statusBannerBody,
                  { color: colors.foreground, textAlign, writingDirection },
                ]}
              >
                {existingDoc.reviewNotes ||
                  (isArabic
                    ? 'تم رفض الوثيقة السابقة. يرجى إرفاق نسخة أوضح لإعادة المراجعة.'
                    : 'Your previous document was rejected. Please attach a clearer copy.')}
              </Text>
            </View>
          ) : null}

          {/* Already submitted document state */}
          {existingDoc && existingDoc.reviewStatus === 'submitted' ? (
            <View
              style={[
                styles.submittedCard,
                { backgroundColor: colors.card, borderColor: colors.primary },
              ]}
            >
              <View style={[styles.uploadIconCircle, { backgroundColor: colors.accent }]}>
                <MaterialCommunityIcons
                  name="file-check-outline"
                  size={28}
                  color={colors.primary}
                />
              </View>
              <Text style={[styles.submittedTitle, { color: colors.foreground }]}>
                {isArabic
                  ? 'تم إرسال وثيقة الترخيص وهي قيد المراجعة'
                  : 'License document submitted and awaiting review'}
              </Text>
              <Text style={[styles.submittedMeta, { color: colors.mutedForeground }]}>
                {existingDoc.originalFilename} •{' '}
                {formatFileSize(existingDoc.fileSizeBytes, isArabic)}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.replace({
                    pathname: '/account-verification-status',
                    params: { lang: locale },
                  } as never)
                }
                style={[styles.primaryAction, { backgroundColor: colors.foreground }]}
                testID="license-view-status"
              >
                <Text style={[styles.primaryActionText, { color: colors.card }]}>
                  {isArabic ? 'عرض حالة التحقق من الحساب' : 'View verification status'}
                </Text>
              </Pressable>
            </View>
          ) : (
            /* Dashed Upload Dropzone Card matching Stitch screenshot */
            <View
              style={[
                styles.uploadCard,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.primary,
                },
              ]}
            >
              <View style={[styles.uploadIconCircle, { backgroundColor: colors.accent }]}>
                <MaterialCommunityIcons
                  name="file-upload-outline"
                  size={28}
                  color={colors.foreground}
                />
              </View>

              <Text style={[styles.uploadTitle, { color: colors.foreground }]}>
                {isArabic
                  ? 'أرفق وثيقة الترخيص المهني'
                  : 'Attach professional license document'}
              </Text>
              <Text style={[styles.uploadSubtitle, { color: colors.mutedForeground }]}>
                {isArabic
                  ? 'اسحب الملف هنا أو اضغط لاختيار الوثيقة من جهازك'
                  : 'Choose a clear license document from your device'}
              </Text>

              {/* Format Badges */}
              <View style={styles.badgeRow}>
                {(['PNG', 'JPG', 'PDF'] as const).map((fmt) => (
                  <View
                    key={fmt}
                    style={[
                      styles.formatBadge,
                      { backgroundColor: colors.secondary },
                    ]}
                  >
                    <Text
                      style={[styles.formatBadgeText, { color: colors.foreground }]}
                    >
                      {fmt}
                    </Text>
                  </View>
                ))}
              </View>

              <Text style={[styles.limitHint, { color: colors.mutedForeground }]}>
                {isArabic
                  ? `الحد الأقصى لحجم الملف: ${maxMb} ميجابايت وفق سياسة النظام`
                  : `Maximum file size: ${maxMb} MB per system policy`}
              </Text>

              {!storageConfigured ? (
                <Text
                  style={[styles.errorText, { color: colors.destructive }]}
                  testID="license-storage-unconfigured"
                >
                  {isArabic
                    ? 'التخزين الخاص غير مهيأ على الخادم حاليًا. لا يمكن إتمام الرفع الآن.'
                    : 'Private storage is not configured on the server. Upload is currently unavailable.'}
                </Text>
              ) : null}

              {/* Pick File Button */}
              <Pressable
                accessibilityRole="button"
                disabled={picking || uploading || !canUpload}
                onPress={() => void handlePickDocument()}
                style={({ pressed }) => [
                  styles.pickButton,
                  {
                    backgroundColor: colors.accent,
                    borderColor: colors.primary,
                    opacity: pressed || picking || uploading || !canUpload ? 0.72 : 1,
                    flexDirection: direction,
                  },
                ]}
                testID="license-pick-file"
              >
                {picking ? (
                  <ActivityIndicator color={colors.foreground} size="small" />
                ) : (
                  <>
                    <MaterialCommunityIcons
                      name="folder-open-outline"
                      size={20}
                      color={colors.foreground}
                    />
                    <Text
                      style={[styles.pickButtonText, { color: colors.foreground }]}
                    >
                      {selectedFile
                        ? isArabic
                          ? 'تغيير الملف المختار'
                          : 'Replace selected file'
                        : isArabic
                          ? 'اختيار الملف'
                          : 'Choose file'}
                    </Text>
                  </>
                )}
              </Pressable>

              {/* Selected File Preview & Actions */}
              {selectedFile ? (
                <View
                  style={[
                    styles.selectedBox,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                    },
                  ]}
                  testID="license-selected-file"
                >
                  {selectedFile.mimeType === 'application/pdf' &&
                  Platform.OS === 'web' ? (
                    createElement('iframe', {
                      src: selectedFile.uri,
                      title: isArabic
                        ? 'معاينة وثيقة الترخيص'
                        : 'License document preview',
                      style: {
                        width: '100%',
                        height: 240,
                        border: 0,
                        borderRadius: 12,
                        backgroundColor: colors.background,
                      },
                    })
                  ) : selectedFile.mimeType.startsWith('image/') ? (
                    <Image
                      source={{ uri: selectedFile.uri }}
                      style={styles.previewImage}
                      contentFit="cover"
                    />
                  ) : (
                    <View
                      style={[
                        styles.pdfPreviewTile,
                        { backgroundColor: colors.accent },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name="file-pdf-box"
                        size={36}
                        color={colors.destructive}
                      />
                    </View>
                  )}

                  <View
                    style={[
                      styles.selectedMetaRow,
                      { flexDirection: direction },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.selectedName,
                          { color: colors.foreground, textAlign },
                        ]}
                      >
                        {selectedFile.name}
                      </Text>
                      <Text
                        style={[
                          styles.selectedMeta,
                          { color: colors.mutedForeground, textAlign },
                        ]}
                      >
                        {selectedFile.mimeType === 'application/pdf'
                          ? 'PDF'
                          : selectedFile.mimeType === 'image/png'
                            ? 'PNG'
                            : 'JPG'}{' '}
                        • {formatFileSize(selectedFile.size, isArabic)}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={isArabic ? 'إزالة الملف' : 'Remove file'}
                      disabled={uploading}
                      onPress={() => {
                        setSelectedFile(null);
                        setErrorMsg(null);
                      }}
                      style={styles.removeBtn}
                      testID="license-remove-file"
                    >
                      <MaterialCommunityIcons
                        name="close-circle-outline"
                        size={22}
                        color={colors.destructive}
                      />
                    </Pressable>
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ disabled: uploading }}
                    disabled={uploading}
                    onPress={() => void handleUpload()}
                    style={({ pressed }) => [
                      styles.primaryAction,
                      {
                        backgroundColor: colors.foreground,
                        opacity: pressed || uploading ? 0.78 : 1,
                        flexDirection: direction,
                      },
                    ]}
                    testID="license-submit"
                  >
                    {uploading ? (
                      <ActivityIndicator color={colors.card} size="small" />
                    ) : (
                      <>
                        <Text
                          style={[
                            styles.primaryActionText,
                            { color: colors.card },
                          ]}
                        >
                          {isArabic
                            ? 'إرسال الوثيقة للمراجعة'
                            : 'Submit document for review'}
                        </Text>
                        <MaterialCommunityIcons
                          name={isArabic ? 'arrow-left' : 'arrow-right'}
                          size={18}
                          color={colors.card}
                        />
                      </>
                    )}
                  </Pressable>
                </View>
              ) : null}

              {errorMsg ? (
                <Text
                  accessibilityRole="alert"
                  style={[styles.errorText, { color: colors.destructive }]}
                  testID="license-error"
                >
                  {errorMsg}
                </Text>
              ) : null}

              {successMsg ? (
                <Text
                  style={[styles.successText, { color: colors.successForeground }]}
                  testID="license-success"
                >
                  {successMsg}
                </Text>
              ) : null}
            </View>
          )}

          {/* Privacy Notice Box matching Stitch screenshot */}
          <View
            style={[
              styles.privacyCard,
              {
                backgroundColor: colors.secondary,
                borderColor: colors.border,
                flexDirection: direction,
              },
            ]}
          >
            <MaterialCommunityIcons
              name="lock-outline"
              size={20}
              color={colors.foreground}
            />
            <Text
              style={[
                styles.privacyText,
                { color: colors.mutedForeground, textAlign, writingDirection },
              ]}
            >
              {isArabic
                ? 'خصوصيتك محفوظة: تُستخدم وثيقة الترخيص حصراً لأغراض التحقق الإداري من أهليّة الحساب المهني ولا تُشارك مع أي طرف ثالث.'
                : 'Your privacy is protected: your license document is used solely for administrative verification and is never shared with third parties.'}
            </Text>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    minHeight: 58,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSpacer: { width: 38, height: 38 },
  headerTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 16 },
  content: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingTop: 18,
    gap: 16,
  },
  intro: { gap: 6 },
  introHeadingRow: { alignItems: 'center', gap: 6 },
  introTitle: { fontFamily: 'Cairo_700Bold', fontSize: 17, lineHeight: 26 },
  introSubtitle: { fontFamily: 'Cairo_400Regular', fontSize: 12.5, lineHeight: 21 },
  statusBanner: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 4,
  },
  statusBannerTitle: { fontFamily: 'Cairo_700Bold', fontSize: 13 },
  statusBannerBody: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 19 },
  uploadCard: {
    borderRadius: 24,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    padding: 22,
    alignItems: 'center',
    gap: 10,
  },
  submittedCard: {
    borderRadius: 24,
    borderWidth: 1.5,
    padding: 22,
    alignItems: 'center',
    gap: 10,
  },
  submittedTitle: { fontFamily: 'Cairo_700Bold', fontSize: 15, textAlign: 'center' },
  submittedMeta: { fontFamily: 'Cairo_500Medium', fontSize: 12, textAlign: 'center' },
  uploadIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  uploadTitle: { fontFamily: 'Cairo_700Bold', fontSize: 16, textAlign: 'center' },
  uploadSubtitle: { fontFamily: 'Cairo_400Regular', fontSize: 12, textAlign: 'center', lineHeight: 19 },
  badgeRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  formatBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  formatBadgeText: { fontFamily: 'Cairo_600SemiBold', fontSize: 11 },
  limitHint: { fontFamily: 'Cairo_400Regular', fontSize: 11.5, textAlign: 'center', marginTop: 2 },
  pickButton: {
    minHeight: 48,
    width: '100%',
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    marginTop: 6,
  },
  pickButtonText: { fontFamily: 'Cairo_700Bold', fontSize: 14 },
  selectedBox: {
    width: '100%',
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
    gap: 10,
    marginTop: 6,
  },
  previewImage: {
    width: '100%',
    height: 150,
    borderRadius: 12,
  },
  pdfPreviewTile: {
    width: '100%',
    height: 88,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedMetaRow: {
    alignItems: 'center',
    gap: 10,
  },
  selectedName: { fontFamily: 'Cairo_600SemiBold', fontSize: 12.5 },
  selectedMeta: { fontFamily: 'Cairo_400Regular', fontSize: 11 },
  removeBtn: { padding: 4 },
  primaryAction: {
    minHeight: 46,
    width: '100%',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  primaryActionText: { fontFamily: 'Cairo_700Bold', fontSize: 13.5 },
  errorText: { fontFamily: 'Cairo_500Medium', fontSize: 11.5, textAlign: 'center' },
  successText: { fontFamily: 'Cairo_600SemiBold', fontSize: 12, textAlign: 'center' },
  privacyCard: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    alignItems: 'flex-start',
    gap: 12,
  },
  privacyText: { flex: 1, fontFamily: 'Cairo_400Regular', fontSize: 11.5, lineHeight: 19 },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 12,
    maxWidth: 440,
    alignSelf: 'center',
    width: '100%',
  },
  stateCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 16, textAlign: 'center' },
  stateBody: { fontFamily: 'Cairo_400Regular', fontSize: 12, textAlign: 'center', lineHeight: 20 },
});
