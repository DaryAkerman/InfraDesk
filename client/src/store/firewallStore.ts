import { create } from 'zustand';
import type {
  FirewallPolicyState,
  EnvironmentKey,
  StateUpdateEvent,
} from '../types/firewall';
import { setCurrentEtag } from '../api/client';

interface FirewallStore {
  // Active environment
  activeEnvKey: EnvironmentKey | null;
  setActiveEnvKey: (key: EnvironmentKey) => void;

  // Policy state per environment
  policyStates: Partial<Record<EnvironmentKey, FirewallPolicyState>>;
  setPolicyState: (state: FirewallPolicyState) => void;
  applyRemoteUpdate: (event: StateUpdateEvent) => void;

  // Loading / error
  loading: boolean;
  error: string | null;
  setLoading: (v: boolean) => void;
  setError: (v: string | null) => void;

  // Conflict banner
  conflictMessage: string | null;
  setConflictMessage: (msg: string | null) => void;

  // Derived: set of priorities that are duplicated in the active policy
  getDuplicatePriorities: () => Set<number>;

  // Derived: ip group map for the active environment
  getActiveIpGroups: () => Record<string, string[]>;
}

export const useFirewallStore = create<FirewallStore>((set, get) => ({
  activeEnvKey: null,
  setActiveEnvKey: (key) => {
    set({ activeEnvKey: key, error: null });
  },

  policyStates: {},
  setPolicyState: (state) => {
    set((s) => ({
      policyStates: { ...s.policyStates, [state.environmentKey]: state },
    }));
    // Keep the axios ETag in sync
    setCurrentEtag(state.etag);
  },

  applyRemoteUpdate: (event) => {
    set((s) => ({
      policyStates: { ...s.policyStates, [event.environmentKey]: event.state },
    }));
    // Only sync ETag if this is the currently active env
    if (get().activeEnvKey === event.environmentKey) {
      setCurrentEtag(event.state.etag);
    }
  },

  loading: false,
  error: null,
  setLoading: (v) => set({ loading: v }),
  setError: (v) => set({ error: v }),

  conflictMessage: null,
  setConflictMessage: (msg) => set({ conflictMessage: msg }),

  getDuplicatePriorities: () => {
    const { activeEnvKey, policyStates } = get();
    if (!activeEnvKey) return new Set<number>();
    const state = policyStates[activeEnvKey];
    if (!state) return new Set<number>();

    const counts = new Map<number, number>();
    for (const rcg of state.rcgs) {
      counts.set(rcg.priority, (counts.get(rcg.priority) ?? 0) + 1);
    }
    return new Set(
      [...counts.entries()].filter(([, c]) => c > 1).map(([p]) => p)
    );
  },

  getActiveIpGroups: () => {
    const { activeEnvKey, policyStates } = get();
    if (!activeEnvKey) return {};
    return policyStates[activeEnvKey]?.ipGroups ?? {};
  },
}));
