import { useEffect, useState } from 'react';
import { connectSocket, setSocketTokenProvider } from '../api/socketClient';
import { useAuth } from '../auth/AuthProvider';

export function useSocketConnected(): boolean {
  const [connected, setConnected] = useState(false);
  const { getAccessToken } = useAuth();

  useEffect(() => {
    setSocketTokenProvider(getAccessToken);
  }, [getAccessToken]);

  useEffect(() => {
    let mounted = true;
    connectSocket().then((socket) => {
      if (!mounted) return;
      socket.on('connect', () => setConnected(true));
      socket.on('disconnect', () => setConnected(false));
      if (socket.connected) setConnected(true);
    });
    return () => { mounted = false; };
  }, []);

  return connected;
}
