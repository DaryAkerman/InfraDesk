import { create } from 'zustand';
import type { GeneralSettingsState } from '../types/settings';
import type { EnvironmentKey } from '../types/firewall';
import { setCurrentEtag } from '../api/client';

interface SettingsStore {
  activeEnvKey: EnvironmentKey | null;
  setActiveEnvKey: (key: EnvironmentKey) => void;

  settingsStates: Partial<Record<EnvironmentKey, GeneralSettingsState>>;
  setSettingsState: (state: GeneralSettingsState) => void;

  loading: boolean;
  error: string | null;
  setLoading: (v: boolean) => void;
  setError: (v: string | null) => void;

  conflictMessage: string | null;
  setConflictMessage: (msg: string | null) => void;
}

export const useSettingsStore = create<SettingsStore>((set) => ({
  activeEnvKey: null,
  setActiveEnvKey: (key) => set({ activeEnvKey: key, error: null }),

  settingsStates: {},
  setSettingsState: (state) => {
    set((s) => ({
      settingsStates: { ...s.settingsStates, [state.environmentKey]: state },
    }));
    setCurrentEtag(state.etag);
  },

  loading: false,
  error: null,
  setLoading: (v) => set({ loading: v }),
  setError: (v) => set({ error: v }),

  conflictMessage: null,
  setConflictMessage: (msg) => set({ conflictMessage: msg }),
}));
