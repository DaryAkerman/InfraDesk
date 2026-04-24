import { create } from 'zustand';
import type { IpGroupState, EnvironmentKey } from '../types/ipGroup';
import { setCurrentEtag } from '../api/client';

interface IpGroupStore {
  activeEnvKey: EnvironmentKey | null;
  setActiveEnvKey: (key: EnvironmentKey) => void;

  ipGroupStates: Partial<Record<EnvironmentKey, IpGroupState>>;
  setIpGroupState: (state: IpGroupState) => void;

  loading: boolean;
  error: string | null;
  setLoading: (v: boolean) => void;
  setError: (v: string | null) => void;

  conflictMessage: string | null;
  setConflictMessage: (msg: string | null) => void;
}

export const useIpGroupStore = create<IpGroupStore>((set) => ({
  activeEnvKey: null,
  setActiveEnvKey: (key) => set({ activeEnvKey: key, error: null }),

  ipGroupStates: {},
  setIpGroupState: (state) => {
    set((s) => ({
      ipGroupStates: { ...s.ipGroupStates, [state.environmentKey]: state },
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
