import { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { NetworkRuleForm } from './NetworkRuleForm';
import { ApplicationRuleForm } from './ApplicationRuleForm';
import { DnatRuleForm } from './DnatRuleForm';
import type { AnyRule, RuleCollectionType, NetworkRule, ApplicationRule, DnatRule } from '../../types/firewall';
import { useFirewallStore } from '../../store/firewallStore';
import { isValidSlug } from '../../utils/validation';

interface RuleModalProps {
  open: boolean;
  onClose: () => void;
  collectionType: RuleCollectionType;
  existingRule?: AnyRule;
  existingRuleNames?: string[];
  onSave: (rule: AnyRule) => Promise<void>;
}

type RuleTypeChoice = 'network' | 'application' | 'dnat';

function rcTypeToChoice(t: RuleCollectionType): RuleTypeChoice {
  if (t === 'NetworkRuleCollection') return 'network';
  if (t === 'NatRuleCollection') return 'dnat';
  return 'application';
}

function appRuleToStrings(rule: ApplicationRule): string[] {
  return rule.protocols.map((p) => `${p.type}:${p.port}`);
}

export function RuleModal({ open, onClose, collectionType, existingRule, existingRuleNames = [], onSave }: RuleModalProps) {
  const ipGroups = useFirewallStore((s) => s.getActiveIpGroups());

  const [ruleType, setRuleType] = useState<RuleTypeChoice>(rcTypeToChoice(collectionType));
  const [networkState, setNetworkState] = useState<Partial<NetworkRule>>({});
  const [appState, setAppState] = useState<Partial<ApplicationRule> & { protocolStrings?: string[] }>({});
  const [dnatState, setDnatState] = useState<Partial<DnatRule>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Populate form when editing
  useEffect(() => {
    if (!open) return;
    const choice = rcTypeToChoice(collectionType);
    setRuleType(choice);
    if (!existingRule) {
      setNetworkState({});
      setAppState({});
      setDnatState({});
      return;
    }
    if (choice === 'network') setNetworkState(existingRule as NetworkRule);
    if (choice === 'application') {
      const appRule = existingRule as ApplicationRule;
      setAppState({ ...appRule, protocolStrings: appRuleToStrings(appRule) });
    }
    if (choice === 'dnat') setDnatState(existingRule as DnatRule);
  }, [open, existingRule, collectionType]);

  async function handleSave() {
    setError(null);
    let rule: AnyRule;

    try {
      // ── Get name for current type ────────────────────────────────────────────
      const name =
        ruleType === 'network' ? networkState.name :
        ruleType === 'application' ? appState.name :
        dnatState.name;

      if (!name) throw new Error('Rule name is required');
      if (!isValidSlug(name)) throw new Error('Rule name must contain only letters, numbers, and hyphens — no spaces');

      // ── Uniqueness check (exclude current rule when editing) ─────────────────
      const otherNames = existingRule
        ? existingRuleNames.filter((n) => n !== existingRule.name)
        : existingRuleNames;
      if (otherNames.includes(name)) throw new Error(`A rule named "${name}" already exists in this collection`);

      // ── Build typed rule ─────────────────────────────────────────────────────
      if (ruleType === 'network') {
        rule = networkState as NetworkRule;
      } else if (ruleType === 'application') {
        const protos = (appState.protocolStrings ?? []).map((p) => {
          const [type, portStr] = p.split(':');
          return { type: type as 'Http' | 'Https' | 'Mssql', port: parseInt(portStr, 10) };
        });
        const { protocolStrings: _ps, ...rest } = appState;
        rule = { ...rest, protocols: protos } as ApplicationRule;
      } else {
        rule = dnatState as DnatRule;
      }

      setSaving(true);
      await onSave(rule);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  const title = existingRule ? 'Edit Rule' : 'Add Rule';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button variant="primary" loading={saving} onClick={handleSave}>
            {existingRule ? 'Save Changes' : 'Add Rule'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <p className="text-sm text-red-400 bg-red-900/20 border border-red-700 rounded-lg px-3 py-2">{error}</p>}

        {ruleType === 'network' && (
          <NetworkRuleForm value={networkState} onChange={setNetworkState} ipGroups={ipGroups} />
        )}
        {ruleType === 'application' && (
          <ApplicationRuleForm value={appState} onChange={setAppState} ipGroups={ipGroups} />
        )}
        {ruleType === 'dnat' && (
          <DnatRuleForm value={dnatState} onChange={setDnatState} />
        )}
      </div>
    </Modal>
  );
}
