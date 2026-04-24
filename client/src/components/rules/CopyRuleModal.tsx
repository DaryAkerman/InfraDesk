import { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { NetworkRuleForm } from './NetworkRuleForm';
import { ApplicationRuleForm } from './ApplicationRuleForm';
import { DnatRuleForm } from './DnatRuleForm';
import type {
  AnyRule,
  RuleCollectionType,
  NetworkRule,
  ApplicationRule,
  DnatRule,
  RuleCollectionGroup,
  RuleCollection,
  EnvironmentKey,
} from '../../types/firewall';
import { useFirewallStore } from '../../store/firewallStore';
import { isValidSlug } from '../../utils/validation';
import * as api from '../../api/firewallApi';
import toast from 'react-hot-toast';

interface Props {
  open: boolean;
  onClose: () => void;
  rule: AnyRule;
  sourceRcType: RuleCollectionType;
  envKey: EnvironmentKey;
}

function appRuleToStrings(rule: ApplicationRule): string[] {
  return rule.protocols.map((p) => `${p.type}:${p.port}`);
}

function rcTypeLabel(type: RuleCollectionType): string {
  if (type === 'NetworkRuleCollection') return 'Network';
  if (type === 'NatRuleCollection') return 'DNAT';
  return 'Application';
}

export function CopyRuleModal({ open, onClose, rule, sourceRcType, envKey }: Props) {
  const { policyStates, setPolicyState, getActiveIpGroups } = useFirewallStore();
  const ipGroups = getActiveIpGroups();

  const policyState = policyStates[envKey];
  const allRcgs: RuleCollectionGroup[] = policyState?.rcgs ?? [];

  // Only RCGs that contain at least one RC of the same type
  const compatibleRcgs = allRcgs.filter((rcg) =>
    rcg.rule_collections.some((rc) => rc.type === sourceRcType)
  );

  const [targetRcgId, setTargetRcgId] = useState<string>('');
  const [targetRcId, setTargetRcId] = useState<string>('');

  // Rule form state
  const [networkState, setNetworkState] = useState<Partial<NetworkRule>>({});
  const [appState, setAppState] = useState<Partial<ApplicationRule> & { protocolStrings?: string[] }>({});
  const [dnatState, setDnatState] = useState<Partial<DnatRule>>({});

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pre-fill form from the source rule when modal opens
  useEffect(() => {
    if (!open) return;

    setTargetRcgId('');
    setTargetRcId('');
    setError(null);

    if (sourceRcType === 'NetworkRuleCollection') {
      setNetworkState(rule as NetworkRule);
    } else if (sourceRcType === 'ApplicationRuleCollection') {
      const appRule = rule as ApplicationRule;
      setAppState({ ...appRule, protocolStrings: appRuleToStrings(appRule) });
    } else {
      setDnatState(rule as DnatRule);
    }
  }, [open, rule, sourceRcType]);

  // Available RCs for the selected RCG, filtered to matching type
  const targetRcg = allRcgs.find((r) => r.id === targetRcgId);
  const compatibleRcs: RuleCollection[] = targetRcg
    ? targetRcg.rule_collections.filter((rc) => rc.type === sourceRcType)
    : [];

  // Reset RC when RCG changes
  useEffect(() => {
    setTargetRcId('');
  }, [targetRcgId]);

  const targetRc = compatibleRcs.find((rc) => rc.id === targetRcId);

  async function handleSave() {
    setError(null);

    if (!targetRcgId) { setError('Select a destination Rule Collection Group'); return; }
    if (!targetRcId)  { setError('Select a destination Rule Collection'); return; }

    let builtRule: AnyRule;

    try {
      const name =
        sourceRcType === 'NetworkRuleCollection' ? networkState.name :
        sourceRcType === 'ApplicationRuleCollection' ? appState.name :
        dnatState.name;

      if (!name) throw new Error('Rule name is required');
      if (!isValidSlug(name)) throw new Error('Rule name must contain only letters, numbers, and hyphens');

      // Check uniqueness in the target RC
      if (targetRc?.rules.some((r) => r.name === name)) {
        throw new Error(`A rule named "${name}" already exists in the selected collection`);
      }

      if (sourceRcType === 'NetworkRuleCollection') {
        builtRule = networkState as NetworkRule;
      } else if (sourceRcType === 'ApplicationRuleCollection') {
        const protos = (appState.protocolStrings ?? []).map((p) => {
          const [type, portStr] = p.split(':');
          return { type: type as 'Http' | 'Https' | 'Mssql', port: parseInt(portStr, 10) };
        });
        const { protocolStrings: _ps, ...rest } = appState;
        builtRule = { ...rest, protocols: protos } as ApplicationRule;
      } else {
        builtRule = dnatState as DnatRule;
      }

      setSaving(true);
      const state = await api.createRule(envKey, targetRcgId, targetRcId, builtRule);
      setPolicyState(state);
      toast.success(`Rule copied to "${targetRcg?.rule_collection_group_name} / ${targetRc?.name}"`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Copy failed');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Copy Rule"
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button variant="primary" loading={saving} onClick={handleSave}>Copy Rule</Button>
        </>
      }
    >
      <div className="space-y-5">
        {error && (
          <p className="text-sm text-red-400 bg-red-900/20 border border-red-700 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        {/* Destination selectors */}
        <div className="bg-gray-800/50 border border-gray-700/50 rounded-xl p-4 space-y-3">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Destination</p>

          <div className="grid grid-cols-2 gap-3">
            {/* RCG selector */}
            <div className="space-y-1">
              <label className="block text-xs font-medium text-gray-300">Rule Collection Group</label>
              <select
                value={targetRcgId}
                onChange={(e) => setTargetRcgId(e.target.value)}
                className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-brand-500"
              >
                <option value="">— select RCG —</option>
                {compatibleRcgs.map((rcg) => (
                  <option key={rcg.id} value={rcg.id}>
                    {rcg.rule_collection_group_name}
                  </option>
                ))}
              </select>
              {compatibleRcgs.length === 0 && (
                <p className="text-xs text-amber-400">
                  No RCGs contain a {rcTypeLabel(sourceRcType)} rule collection.
                </p>
              )}
            </div>

            {/* RC selector */}
            <div className="space-y-1">
              <label className="block text-xs font-medium text-gray-300">
                Rule Collection <span className="text-gray-500">({rcTypeLabel(sourceRcType)} only)</span>
              </label>
              <select
                value={targetRcId}
                onChange={(e) => setTargetRcId(e.target.value)}
                disabled={!targetRcgId}
                className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-brand-500 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <option value="">— select RC —</option>
                {compatibleRcs.map((rc) => (
                  <option key={rc.id} value={rc.id}>
                    {rc.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Rule form — editable, pre-filled */}
        <div className="border-t border-gray-700/50 pt-4">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">Rule</p>

          {sourceRcType === 'NetworkRuleCollection' && (
            <NetworkRuleForm value={networkState} onChange={setNetworkState} ipGroups={ipGroups} />
          )}
          {sourceRcType === 'ApplicationRuleCollection' && (
            <ApplicationRuleForm value={appState} onChange={setAppState} ipGroups={ipGroups} />
          )}
          {sourceRcType === 'NatRuleCollection' && (
            <DnatRuleForm value={dnatState} onChange={setDnatState} />
          )}
        </div>
      </div>
    </Modal>
  );
}
