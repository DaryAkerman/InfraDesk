import { useEffect, useState, useCallback } from 'react';
import { TopBar } from '../components/layout/TopBar';
import { Sidebar } from '../components/layout/Sidebar';
import { RcgList } from '../components/rcg/RcgList';
import { useFirewallStore } from '../store/firewallStore';
import { useFirewallSocket } from '../hooks/useFirewallSocket';
import { useAuth } from '../auth/AuthProvider';
import { setTokenProvider } from '../api/client';
import * as api from '../api/firewallApi';
import type { Environment, EnvironmentKey } from '../types/firewall';
import { Loader2, AlertTriangle } from 'lucide-react';

export function DashboardPage() {
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const { activeEnvKey, setActiveEnvKey, policyStates, setPolicyState, loading, setLoading, error, setError } = useFirewallStore();
  const { getAccessToken } = useAuth();
  const socketConnected = useFirewallSocket(activeEnvKey);

  // Wire token provider once
  useEffect(() => {
    setTokenProvider(getAccessToken);
  }, [getAccessToken]);

  // Load environments
  useEffect(() => {
    api.fetchEnvironments()
      .then(setEnvironments)
      .catch(() => setError('Failed to load environments'));
  }, [setError]);

  // Load policy when env changes
  const loadPolicy = useCallback(async (envKey: EnvironmentKey) => {
    setLoading(true);
    setError(null);
    try {
      const state = await api.fetchPolicy(envKey);
      setPolicyState(state);
    } catch {
      setError('Failed to load firewall policy. Check your connection and permissions.');
    } finally {
      setLoading(false);
    }
  }, [setLoading, setError, setPolicyState]);

  useEffect(() => {
    if (activeEnvKey) loadPolicy(activeEnvKey);
  }, [activeEnvKey, loadPolicy]);

  function handleSelectEnv(key: EnvironmentKey) {
    setActiveEnvKey(key);
  }

  const activeState = activeEnvKey ? policyStates[activeEnvKey] : null;

  return (
    <div className="flex flex-col h-screen bg-gray-950 text-white overflow-hidden">
      <TopBar socketConnected={socketConnected} feature="firewall" envKey={activeEnvKey} />

      <div className="flex flex-1 overflow-hidden">
        <Sidebar
          environments={environments}
          activeKey={activeEnvKey}
          onSelect={handleSelectEnv}
        />

        <main className="flex-1 overflow-hidden flex flex-col">
          {!activeEnvKey && (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <p className="text-gray-500 text-sm">Select an environment from the sidebar to get started.</p>
              </div>
            </div>
          )}

          {activeEnvKey && loading && (
            <div className="flex-1 flex items-center justify-center">
              <div className="flex flex-col items-center gap-3">
                <Loader2 size={24} className="text-brand-400 animate-spin" />
                <p className="text-gray-400 text-sm">Loading policy…</p>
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
            <RcgList
              envKey={activeEnvKey}
              state={activeState}
              onRefresh={() => loadPolicy(activeEnvKey)}
              loading={loading}
            />
          )}
        </main>
      </div>
    </div>
  );
}
