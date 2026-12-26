import type { ProfessionalApplicationRequest, ProfessionalApplicationResponse } from '@workspace/api-client-react';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { getApiOrigin } from '@/lib/apiOrigin';

/** Photo or PDF of the commercial register / pharmacy licence. */
export type BusinessDocument = { uri: string; name: string; mimeType: string; size: number | null; file?: File };

export type DocumentProblem = 'type' | 'size' | 'camera' | 'open';

const TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const MAX_BYTES = 10 * 1024 * 1024;

function mimeOf(name: string, raw?: string | null): string {
  const mime = raw?.toLowerCase().trim() ?? '';
  if (mime === 'image/jpg') return 'image/jpeg';
  if (TYPES.includes(mime)) return mime;
  const lower = name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.png')) return 'image/png';
  return /\.jpe?g$/.test(lower) ? 'image/jpeg' : mime;
}

function checked(document: BusinessDocument): BusinessDocument {
  if (!TYPES.includes(document.mimeType)) throw 'type' satisfies DocumentProblem;
  if (document.size !== null && document.size > MAX_BYTES) throw 'size' satisfies DocumentProblem;
  return document;
}

/** Returns null when the person closes the picker. Throws a DocumentProblem. */
export async function pickDocument(from: 'camera' | 'photos' | 'files'): Promise<BusinessDocument | null> {
  if (from === 'files') {
    const result = await DocumentPicker.getDocumentAsync({ type: TYPES, copyToCacheDirectory: true, multiple: false });
    const asset = result.canceled ? null : result.assets?.[0];
    if (!asset) return null;
    return checked({ uri: asset.uri, name: asset.name, mimeType: mimeOf(asset.name, asset.mimeType), size: asset.size ?? null, file: (asset as { file?: File }).file });
  }
  if (from === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) throw 'camera' satisfies DocumentProblem;
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8 };
  const result = await (from === 'camera' ? ImagePicker.launchCameraAsync(options) : ImagePicker.launchImageLibraryAsync(options));
  const asset = result.canceled ? null : result.assets?.[0];
  if (!asset) return null;
  const mimeType = mimeOf(asset.fileName ?? asset.uri, asset.mimeType);
  return checked({ uri: asset.uri, name: asset.fileName ?? `document.${mimeType === 'image/png' ? 'png' : 'jpg'}`, mimeType, size: asset.fileSize ?? null });
}

/** The browser sends the file itself, a phone sends its address. */
export async function appendDocument(form: FormData, document: BusinessDocument): Promise<void> {
  if (Platform.OS === 'web') {
    form.append('document', document.file ?? (await (await fetch(document.uri)).blob()), document.name);
  } else {
    form.append('document', { uri: document.uri, name: document.name, type: document.mimeType } as unknown as Blob);
  }
}

/** Sends the whole application at once, so the store never receives half a file. */
export async function sendApplication(data: ProfessionalApplicationRequest, document: BusinessDocument | null, accessToken: string): Promise<ProfessionalApplicationResponse> {
  const form = new FormData();
  Object.entries(data).forEach(([key, value]) => {
    if (value) form.append(key, String(value));
  });
  if (document) await appendDocument(form, document);
  const response = await fetch(`${getApiOrigin()}/api/account/professional-application`, {
    method: 'POST',
    headers: { Accept: 'application/json', Authorization: `Bearer ${accessToken}`, 'ngrok-skip-browser-warning': '1' },
    body: form,
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw { status: response.status, data: body };
  return body as ProfessionalApplicationResponse;
}
