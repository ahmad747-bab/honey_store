import { Platform, Share } from 'react-native';

/** Copies on the web. On a phone it opens the share sheet, which has a Copy button. Returns true when it was copied. */
export async function copyText(text: string): Promise<boolean> {
  if (Platform.OS !== 'web') {
    await Share.share({ message: text });
    return false;
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Without https the browser refuses: the old way still works.
    const field = document.createElement('textarea');
    field.value = text;
    field.style.position = 'fixed';
    field.style.opacity = '0';
    document.body.appendChild(field);
    field.select();
    const done = document.execCommand('copy');
    field.remove();
    return done;
  }
}
