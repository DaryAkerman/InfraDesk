import { useEffect, useCallback } from 'react';
import { TopBar } from '../components/layout/TopBar';
import { Sidebar } from '../components/layout/Sidebar';
import { SettingsPanel } from '../components/settings/SettingsPanel';
import { useSettingsStore } from '../store/settingsStore';
import { useSocketConnected } from '../hooks/useSocketConnected';
import { useAuth } from '../auth/AuthProvider';
import { setTokenProvider } from '../api/client';
import * as firewallApi from '../api/firewallApi';
import * as settingsApi from '../api/settingsApi';
import type { Environment, EnvironmentKey } from '../types/firewall';
import { Loader2, AlertTriangle } from 'lucide-react';
import { useState } from 'react';

export function SettingsPage() {
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const {
    activeEnvKey,
    setActiveEnvKey,
    settingsStates,
    setSettingsState,
    loading,
    setLoading,
    error,
    setError,
  } = useSettingsStore();
  const { getAccessToken } = useAuth();
  const socketConnected = useSocketConnected();

  useEffect(() => {
    setTokenProvider(getAccessToken);
  }, [getAccessToken]);

  useEffect(() => {
    firewallApi.fetchEnvironments()
      .then(setEnvironments)
      .catch(() => setError('Failed to load environments'));
  }, [setError]);

  const loadSettings = useCallback(async (envKey: EnvironmentKey) => {
    setLoading(true);
    setError(null);
    try {
      const state = await settingsApi.fetchSettings(envKey);
      setSettingsState(state);
    } catch {
      setError('Failed to load settings. Check your connection and permissions.');
    } finally {
      setLoading(false);
    }
  }, [setLoading, setError, setSettingsState]);

  useEffect(() => {
    if (activeEnvKey) loadSettings(activeEnvKey);
  }, [activeEnvKey, loadSettings]);

  const activeState = activeEnvKey ? settingsStates[activeEnvKey] : null;

  return (
    <div className="flex flex-col h-screen bg-gray-950 text-white overflow-hidden">
      <TopBar socketConnected={socketConnected} feature="settings" envKey={activeEnvKey} />

      <div className="flex flex-1 overflow-hidden">
        <Sidebar
          environments={environments}
          activeKey={activeEnvKey}
          onSelect={setActiveEnvKey}
        />

        <main className="flex-1 overflow-hidden flex flex-col">
          {!activeEnvKey && (
            <div className="flex-1 flex items-center justify-center">
              <p className="text-gray-500 text-sm">Select an environment from the sidebar to get started.</p>
            </div>
          )}

          {activeEnvKey && loading && (
            <div className="flex-1 flex items-center justify-center">
              <div className="flex flex-col items-center gap-3">
                <Loader2 size={24} className="text-blue-400 animate-spin" />
                <p className="text-gray-400 text-sm">Loading settings…</p>
              </div>
            </div>
          )}

          {activeEnvKey && !loading && error && (
            <div className="flex-1 flex items-center justify-center p-8">
              <div className="bg-red-900/20 border border-red-700 rounded-xl p-6 max-w-md text-center">
                <AlertTriangle size={24} className="text-red-400 mx-auto mb-3" />
                <p className="text-red-300 text-sm">{error}</p>
              </div>
            </div>
          )}

          {activeEnvKey && !loading && !error && activeState && (
            <SettingsPanel
              envKey={activeEnvKey}
              state={activeState}
              onRefresh={() => loadSettings(activeEnvKey)}
              loading={loading}
            />
          )}
        </main>
      </div>
    </div>
  );
}
