import { io, Socket } from 'socket.io-client';
import type { StateUpdateEvent } from '../types/firewall';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';

let socket: Socket | null = null;
let _getToken: (() => Promise<string>) | null = null;

export function setSocketTokenProvider(fn: () => Promise<string>) {
  _getToken = fn;
}

export async function connectSocket(): Promise<Socket> {
  if (socket?.connected) return socket;

  let token = '';
  if (_getToken) {
    try {
      token = await _getToken();
    } catch {
      // proceed without token in dev
    }
  }

  socket = io(API_BASE, {
    auth: { token },
    reconnection: true,
    reconnectionDelay: 2000,
  });

  return socket;
}

export function getSocket(): Socket | null {
  return socket;
}

export function joinEnvironmentRoom(envKey: string) {
  socket?.emit('join', { envKey });
}

export function leaveEnvironmentRoom(envKey: string) {
  socket?.emit('leave', { envKey });
}

export function onStateUpdated(cb: (event: StateUpdateEvent) => void) {
  socket?.on('state:updated', cb);
}

export function offStateUpdated(cb: (event: StateUpdateEvent) => void) {
  socket?.off('state:updated', cb);
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}
