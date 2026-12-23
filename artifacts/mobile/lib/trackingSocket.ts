import { io, type Socket } from 'socket.io-client';

/**
 * Optional live channel. The store server is asked every few seconds instead, so nothing
 * connects here unless EXPO_PUBLIC_SOCKET_URL points to a Socket.IO server.
 */
export function createTrackingSocket(accessToken: string): Socket | null {
  const origin = process.env.EXPO_PUBLIC_SOCKET_URL?.trim();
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
