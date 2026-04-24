import { create } from 'zustand';
import type { AppGwState, EnvironmentKey } from '../types/appgw';
import { setCurrentEtag } from '../api/client';

interface AppGwStore {
  activeEnvKey: EnvironmentKey | null;
  setActiveEnvKey: (key: EnvironmentKey) => void;

  appGwStates: Partial<Record<EnvironmentKey, AppGwState>>;
  setAppGwState: (state: AppGwState) => void;

  loading: boolean;
  error: string | null;
  setLoading: (v: boolean) => void;
  setError: (v: string | null) => void;

  conflictMessage: string | null;
  setConflictMessage: (msg: string | null) => void;
}

export const useAppGwStore = create<AppGwStore>((set) => ({
  activeEnvKey: null,
  setActiveEnvKey: (key) => set({ activeEnvKey: key, error: null }),

  appGwStates: {},
  setAppGwState: (state) => {
    set((s) => ({
      appGwStates: { ...s.appGwStates, [state.environmentKey]: state },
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
