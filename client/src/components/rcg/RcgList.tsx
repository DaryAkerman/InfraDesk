import { useMemo, useState } from 'react';
import { Plus, RefreshCw, AlertCircle } from 'lucide-react';
import { RcgCard } from './RcgCard';
import { RcgCreateModal } from './RcgCreateModal';
import { Button } from '../ui/Button';
import { ConflictBanner } from '../ui/ConflictBanner';
import type { FirewallPolicyState, EnvironmentKey, CreateRcgPayload, RuleCollectionType } from '../../types/firewall';
import * as api from '../../api/firewallApi';
import { useFirewallStore } from '../../store/firewallStore';
import toast from 'react-hot-toast';

type TabKey = 'all' | 'network' | 'application' | 'dnat';

const TABS: { key: TabKey; label: string; type?: RuleCollectionType }[] = [
  { key: 'all',         label: 'All' },
  { key: 'network',     label: 'Network',     type: 'NetworkRuleCollection' },
  { key: 'application', label: 'Application', type: 'ApplicationRuleCollection' },
  { key: 'dnat',        label: 'DNAT',        type: 'NatRuleCollection' },
];

interface RcgListProps {
  envKey: EnvironmentKey;
  state: FirewallPolicyState;
  onRefresh: () => void;
  loading: boolean;
}

export function RcgList({ envKey, state, onRefresh, loading }: RcgListProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('all');
  const { setPolicyState, getDuplicatePriorities, setConflictMessage } = useFirewallStore();

  // When a specific tab is active, pre-select and lock that RC type in the create modal
  const defaultRcType = useMemo((): RuleCollectionType | undefined => {
    if (activeTab === 'network')     return 'NetworkRuleCollection';
    if (activeTab === 'application') return 'ApplicationRuleCollection';
    if (activeTab === 'dnat')        return 'NatRuleCollection';
    return undefined;
  }, [activeTab]);

  const duplicatePriorities = getDuplicatePriorities();
  const existingPriorities = useMemo(
    () => new Set(state.rcgs.map((r) => r.priority)),
    [state.rcgs]
  );

  // Count RCGs per tab for badges
  const tabCounts = useMemo(() => {
    const counts: Record<TabKey, number> = { all: state.rcgs.length, network: 0, application: 0, dnat: 0 };
    for (const rcg of state.rcgs) {
      const types = new Set(rcg.rule_collections.map((rc) => rc.type));
      if (types.has('NetworkRuleCollection'))     counts.network++;
      if (types.has('ApplicationRuleCollection')) counts.application++;
      if (types.has('NatRuleCollection'))         counts.dnat++;
    }
    return counts;
  }, [state.rcgs]);

  // Filter RCGs by active tab
  const visibleRcgs = useMemo(() => {
    const tab = TABS.find((t) => t.key === activeTab);
    if (!tab?.type) return state.rcgs;
    return state.rcgs.filter((rcg) =>
      rcg.rule_collections.some((rc) => rc.type === tab.type)
    );
  }, [state.rcgs, activeTab]);

  async function handleCreate(payload: CreateRcgPayload) {
    try {
      const newState = await api.createRcg(envKey, payload);
      setPolicyState(newState);
      toast.success('Rule collection group created');
    } catch (err: unknown) {
      const apiErr = err as { response?: { status?: number; data?: { error?: string } } };
      if (apiErr.response?.status === 409) {
        setConflictMessage(
          apiErr.response.data?.error ?? 'Save conflict. Another user made changes. Please refresh.'
        );
      } else {
        toast.error('Failed to create rule collection group');
      }
    }
  }

  const hasDuplicates = duplicatePriorities.size > 0;

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">{state.policyName}</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            {state.rcgs.length} rule collection group{state.rcgs.length !== 1 ? 's' : ''}
            {state.lastModifiedBy && ` · Last updated by ${state.lastModifiedBy}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="ghost" icon={<RefreshCw size={13} />} loading={loading} onClick={onRefresh}>
            Refresh
          </Button>
          <Button size="sm" variant="primary" icon={<Plus size={13} />} onClick={() => setCreateOpen(true)}>
            New Group
          </Button>
        </div>
      </div>

      {/* Google-style tab bar */}
      <div className="border-b border-gray-700">
        <nav className="-mb-px flex gap-0">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={[
                  'relative px-4 py-2.5 text-sm font-medium transition-colors select-none',
                  'focus:outline-none',
                  isActive
                    ? 'text-brand-400'
                    : 'text-gray-500 hover:text-gray-300',
                ].join(' ')}
              >
                {tab.label}
                {tabCounts[tab.key] > 0 && tab.key !== 'all' && (
                  <span className={[
                    'ml-1.5 text-xs px-1.5 py-0.5 rounded-full font-normal',
                    isActive ? 'bg-brand-400/15 text-brand-400' : 'bg-gray-700 text-gray-400',
                  ].join(' ')}>
                    {tabCounts[tab.key]}
                  </span>
                )}
                {tab.key === 'all' && (
                  <span className={[
                    'ml-1.5 text-xs px-1.5 py-0.5 rounded-full font-normal',
                    isActive ? 'bg-brand-400/15 text-brand-400' : 'bg-gray-700 text-gray-400',
                  ].join(' ')}>
                    {tabCounts.all}
                  </span>
                )}
                {/* Active underline */}
                {isActive && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand-400 rounded-t" />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <ConflictBanner />

      {/* Duplicate priority warning */}
      {hasDuplicates && (
        <div className="flex items-start gap-2 bg-red-900/20 border border-red-700/50 rounded-lg px-4 py-3">
          <AlertCircle size={14} className="text-red-400 mt-0.5 shrink-0" />
          <p className="text-sm text-red-300">
            Duplicate priorities detected ({[...duplicatePriorities].join(', ')}). Priorities must be unique within a policy.
          </p>
        </div>
      )}

      {/* RCG list */}
      {state.rcgs.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-gray-500 mb-4">No rule collection groups yet.</p>
          <Button variant="primary" icon={<Plus size={14} />} onClick={() => setCreateOpen(true)}>
            Create your first group
          </Button>
        </div>
      ) : visibleRcgs.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-gray-500">No rule collection groups contain {TABS.find(t => t.key === activeTab)?.label} rules.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleRcgs
            .slice()
            .sort((a, b) => a.priority - b.priority)
            .map((rcg) => (
              <RcgCard
                key={rcg.id}
                envKey={envKey}
                rcg={rcg}
                existingPriorities={existingPriorities}
                duplicatePriorities={duplicatePriorities}
              />
            ))}
        </div>
      )}

      <RcgCreateModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        existingPriorities={existingPriorities}
        ipGroups={state.ipGroups}
        onSave={handleCreate}
        defaultRcType={defaultRcType}
      />
    </div>
  );
}
