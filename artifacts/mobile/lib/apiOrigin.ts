// Esraa Royal Honey server (Laravel). EXPO_PUBLIC_API_URL still overrides it.
const STORE_SERVER_URL = 'https://chuck-rind-golf.ngrok-free.dev/app';

/** The one server address every part of the app talks to. */
export function getApiOrigin(): string {
  const url = process.env.EXPO_PUBLIC_API_URL?.trim() || STORE_SERVER_URL;
  return url.replace(/\/api\/?$/, '').replace(/\/+$/, '');
}
