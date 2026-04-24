import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  connectSocket,
  joinEnvironmentRoom,
  leaveEnvironmentRoom,
  onStateUpdated,
  offStateUpdated,
} from '../api/socketClient';
import { useFirewallStore } from '../store/firewallStore';
import { useAuth } from '../auth/AuthProvider';
import { setSocketTokenProvider } from '../api/socketClient';
import type { StateUpdateEvent, EnvironmentKey } from '../types/firewall';

export function useFirewallSocket(envKey: EnvironmentKey | null) {
  const [connected, setConnected] = useState(false);
  const { applyRemoteUpdate } = useFirewallStore();
  const { getAccessToken, account } = useAuth();

  // Register token provider once
  useEffect(() => {
    setSocketTokenProvider(getAccessToken);
  }, [getAccessToken]);

  // Connect socket on mount
  useEffect(() => {
    let mounted = true;

    connectSocket().then((socket) => {
      if (!mounted) return;

      socket.on('connect', () => setConnected(true));
      socket.on('disconnect', () => setConnected(false));
      if (socket.connected) setConnected(true);
    });

    return () => {
      mounted = false;
    };
  }, []);

  // Join/leave room when active env changes
  useEffect(() => {
    if (!envKey) return;
    joinEnvironmentRoom(envKey);

    const handler = (event: StateUpdateEvent) => {
      // Don't show toast for own changes
      if (event.changedBy !== account?.name && event.changedBy !== account?.username) {
        toast(`Updated by ${event.changedBy}`, { icon: '🔄' });
      }
      applyRemoteUpdate(event);
    };

    onStateUpdated(handler);

    return () => {
      leaveEnvironmentRoom(envKey);
      offStateUpdated(handler);
    };
  }, [envKey, account, applyRemoteUpdate]);

  return connected;
}
