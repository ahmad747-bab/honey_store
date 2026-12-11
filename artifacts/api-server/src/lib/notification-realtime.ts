import type { Server as SocketIOServer } from "socket.io";

let activeIo: SocketIOServer | null = null;

export function notificationUserRoom(userId: string): string {
  return `user:${userId}`;
}

export function setNotificationSocketServer(io: SocketIOServer): void {
  activeIo = io;
}

export function broadcastNotificationsChanged(userIds: Iterable<string>): void {
  if (!activeIo) return;
  for (const userId of new Set(userIds)) {
    activeIo.to(notificationUserRoom(userId)).emit("notifications:changed");
  }
}
