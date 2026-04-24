import { useEffect, useCallback, useState } from 'react';
import { TopBar } from '../components/layout/TopBar';
import { Sidebar } from '../components/layout/Sidebar';
import { AppGwList } from '../components/appgw/AppGwList';
import { WafPolicyPanel } from '../components/appgw/WafPolicyPanel';
import { useAppGwStore } from '../store/appGwStore';
import { useWafPolicyStore } from '../store/wafPolicyStore';
import { useSocketConnected } from '../hooks/useSocketConnected';
import { useAuth } from '../auth/AuthProvider';
import { setTokenProvider } from '../api/client';
import * as firewallApi from '../api/firewallApi';
import * as appGwApi from '../api/appGwApi';
import * as wafApi from '../api/wafPolicyApi';
import type { Environment, EnvironmentKey } from '../types/firewall';
import { Loader2, AlertTriangle } from 'lucide-react';
import React from 'react';

type TabKey = 'entries' | 'waf-policy';

export function AppGwPage() {
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [activeTab, setActiveTab] = useState<TabKey>('entries');

  const {
    activeEnvKey,
    setActiveEnvKey,
    appGwStates,
    setAppGwState,
    loading: appGwLoading,
    setLoading: setAppGwLoading,
    error: appGwError,
    setError: setAppGwError,
  } = useAppGwStore();

  const {
    wafStates,
    setWafState,
    loading: wafLoading,
    setLoading: setWafLoading,
    error: wafError,
    setError: setWafError,
  } = useWafPolicyStore();

  const { getAccessToken } = useAuth();
  const socketConnected = useSocketConnected();

  useEffect(() => {
    setTokenProvider(getAccessToken);
  }, [getAccessToken]);

  useEffect(() => {
    firewallApi.fetchEnvironments()
      .then(setEnvironments)
      .catch(() => setAppGwError('Failed to load environments'));
  }, [setAppGwError]);

  const loadAppGw = useCallback(async (envKey: EnvironmentKey) => {
    setAppGwLoading(true);
    setAppGwError(null);
    try {
      const state = await appGwApi.fetchAppGw(envKey);
      setAppGwState(state);
    } catch {
      setAppGwError('Failed to load Application Gateway configuration. Check your connection and permissions.');
    } finally {
      setAppGwLoading(false);
    }
  }, [setAppGwLoading, setAppGwError, setAppGwState]);

  const loadWafPolicy = useCallback(async (envKey: EnvironmentKey) => {
    setWafLoading(true);
    setWafError(null);
    try {
      const state = await wafApi.fetchWafPolicy(envKey);
      setWafState(state);
    } catch {
      setWafError('Failed to load WAF policy. Check your connection and permissions.');
    } finally {
      setWafLoading(false);
    }
  }, [setWafLoading, setWafError, setWafState]);

  // Load both when environment changes
  useEffect(() => {
    if (!activeEnvKey) return;
    loadAppGw(activeEnvKey);
    loadWafPolicy(activeEnvKey);
  }, [activeEnvKey, loadAppGw, loadWafPolicy]);

  const activeAppGwState = activeEnvKey ? appGwStates[activeEnvKey] : null;
  const activeWafState = activeEnvKey ? wafStates[activeEnvKey] : null;

  const tabLoading = activeTab === 'entries' ? appGwLoading : wafLoading;
  const tabError = activeTab === 'entries' ? appGwError : wafError;

  return (
    <div className="flex flex-col h-screen bg-gray-950 text-white overflow-hidden">
      <TopBar socketConnected={socketConnected} feature="appgw" envKey={activeEnvKey} />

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

          {activeEnvKey && (
            <>
              {/* Tabs */}
              <div className="flex border-b border-gray-800 px-4 pt-2 gap-1 shrink-0">
                <TabButton active={activeTab === 'entries'} onClick={() => setActiveTab('entries')}>
                  AppGW
                </TabButton>
                <TabButton active={activeTab === 'waf-policy'} onClick={() => setActiveTab('waf-policy')}>
                  WAF
                </TabButton>
              </div>

              {/* Loading */}
              {tabLoading && (
                <div className="flex-1 flex items-center justify-center">
                  <div className="flex flex-col items-center gap-3">
                    <Loader2 size={24} className="text-blue-400 animate-spin" />
                    <p className="text-gray-400 text-sm">Loading…</p>
                  </div>
                </div>
              )}

              {/* Error */}
              {!tabLoading && tabError && (
                <div className="flex-1 flex items-center justify-center p-8">
                  <div className="bg-red-900/20 border border-red-700 rounded-xl p-6 max-w-md text-center">
                    <AlertTriangle size={24} className="text-red-400 mx-auto mb-3" />
                    <p className="text-red-300 text-sm">{tabError}</p>
                  </div>
                </div>
              )}

              {/* Entries tab */}
              {activeTab === 'entries' && !appGwLoading && !appGwError && activeAppGwState && (
                <AppGwList
                  envKey={activeEnvKey}
                  state={activeAppGwState}
                  onRefresh={() => loadAppGw(activeEnvKey)}
                  loading={appGwLoading}
                />
              )}

              {/* WAF Policy tab */}
              {activeTab === 'waf-policy' && !wafLoading && !wafError && activeWafState && (
                <WafPolicyPanel
                  envKey={activeEnvKey}
                  state={activeWafState}
                  onRefresh={() => loadWafPolicy(activeEnvKey)}
                  loading={wafLoading}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 text-sm font-medium rounded-t-lg border-b-2 transition-colors ${
        active
          ? 'border-brand-500 text-white'
          : 'border-transparent text-gray-500 hover:text-gray-300'
      }`}
    >
      {children}
    </button>
  );
}
