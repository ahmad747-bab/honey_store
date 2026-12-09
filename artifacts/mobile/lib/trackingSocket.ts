import { io, type Socket } from 'socket.io-client';

export function resolveApiOrigin(): string | null {
  const configured =
    process.env.EXPO_PUBLIC_API_URL?.trim() ||
    (process.env.EXPO_PUBLIC_DOMAIN
      ? `https://${process.env.EXPO_PUBLIC_DOMAIN}`
      : '');
  if (!configured) return null;
  return configured.replace(/\/api\/?$/, '').replace(/\/+$/, '');
}

export function createTrackingSocket(accessToken: string): Socket | null {
  const origin = resolveApiOrigin();
  if (!origin || !accessToken) return null;

  return io(origin, {
    path: '/api/socket.io',
    auth: { token: accessToken },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1500,
    reconnectionDelayMax: 10000,
    timeout: 10000,
  });
}
