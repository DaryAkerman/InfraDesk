import { create } from 'zustand';
import type { WafPolicyState } from '../types/wafPolicy';
import type { EnvironmentKey } from '../types/firewall';
import { setCurrentEtag } from '../api/client';

interface WafPolicyStore {
  wafStates: Partial<Record<EnvironmentKey, WafPolicyState>>;
  setWafState: (state: WafPolicyState) => void;

  loading: boolean;
  error: string | null;
  setLoading: (v: boolean) => void;
  setError: (v: string | null) => void;
}

export const useWafPolicyStore = create<WafPolicyStore>((set) => ({
  wafStates: {},
  setWafState: (state) => {
    set((s) => ({
      wafStates: { ...s.wafStates, [state.environmentKey]: state },
    }));
    setCurrentEtag(state.etag);
  },

  loading: false,
  error: null,
  setLoading: (v) => set({ loading: v }),
  setError: (v) => set({ error: v }),
}));
