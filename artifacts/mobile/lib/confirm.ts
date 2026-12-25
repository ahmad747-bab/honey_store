import { Alert, Platform } from 'react-native';

/** Asks before doing something. React Native's Alert shows nothing in a browser, so the web app uses the browser's own question. */
export function askToConfirm(
  { title, body, yes, no, destructive = false }: { title: string; body: string; yes: string; no: string; destructive?: boolean },
  onYes: () => void,
) {
  if (Platform.OS === 'web') {
    if (globalThis.confirm(`${title}\n${body}`)) onYes();
    return;
  }
  Alert.alert(title, body, [
    { text: no, style: 'cancel' },
    { text: yes, style: destructive ? 'destructive' : 'default', onPress: onYes },
  ]);
}
