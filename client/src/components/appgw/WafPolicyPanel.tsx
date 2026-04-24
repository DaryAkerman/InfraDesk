import { useState, useCallback } from 'react';
import { Save, RefreshCw, Plus, Trash2, Pencil, ChevronDown, ChevronRight } from 'lucide-react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { WafCustomRuleModal } from './WafCustomRuleModal';
import type { EnvironmentKey } from '../../types/firewall';
import type {
  WafPolicyState,
  WafPolicyConfig,
  WafPolicySettings,
  WafCustomRule,
  WafExclusion,
  WafExcludedRuleSet,
  WafRuleSet,
  WafRuleGroupOverride,
  WafRuleOverride,
} from '../../types/wafPolicy';
import * as api from '../../api/wafPolicyApi';
import { useWafPolicyStore } from '../../store/wafPolicyStore';
import toast from 'react-hot-toast';

interface Props {
  envKey: EnvironmentKey;
  state: WafPolicyState;
  onRefresh: () => void;
  loading: boolean;
}

// ─── Option lists ─────────────────────────────────────────────────────────────

const MATCH_VARIABLE_OPTS = [
  { value: 'RequestHeaderNames', label: 'RequestHeaderNames' },
  { value: 'RequestCookieNames', label: 'RequestCookieNames' },
  { value: 'RequestArgNames', label: 'RequestArgNames' },
];

const SELECTOR_OPERATOR_OPTS = [
  { value: 'Equals', label: 'Equals' },
  { value: 'Contains', label: 'Contains' },
  { value: 'StartsWith', label: 'StartsWith' },
  { value: 'EndsWith', label: 'EndsWith' },
];

const RULE_OVERRIDE_ACTION_OPTS = [
  { value: 'Log', label: 'Log' },
  { value: 'Block', label: 'Block' },
  { value: 'Allow', label: 'Allow' },
  { value: 'AnomalyScoring', label: 'AnomalyScoring' },
];

// ─── Toggle ───────────────────────────────────────────────────────────────────

function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!value)}
      className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${value ? 'bg-brand-500' : 'bg-gray-600'}`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${value ? 'translate-x-4.5' : 'translate-x-0.5'}`}
      />
    </button>
  );
}

// ─── Policy Settings Section ──────────────────────────────────────────────────

function PolicySettingsSection({
  settings,
  onChange,
}: {
  settings: WafPolicySettings;
  onChange: (s: WafPolicySettings) => void;
}) {
  return (
    <section className="bg-gray-900 border border-gray-700/60 rounded-xl p-5 space-y-4">
      <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wide">Policy Settings</h3>

      <div className="flex items-center justify-between">
        <label className="text-sm text-gray-300">Enabled</label>
        <Toggle value={settings.enabled} onChange={(v) => onChange({ ...settings, enabled: v })} />
      </div>

      <div>
        <Select
          label="Mode"
          value={settings.mode}
          options={[{ value: 'Prevention', label: 'Prevention' }, { value: 'Detection', label: 'Detection' }]}
          onChange={(e) => onChange({ ...settings, mode: e.target.value as 'Prevention' | 'Detection' })}
        />
      </div>

      <div className="flex items-center justify-between">
        <label className="text-sm text-gray-300">Request Body Check</label>
        <Toggle value={settings.request_body_check} onChange={(v) => onChange({ ...settings, request_body_check: v })} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Input
          label="File Upload Limit (MB)"
          type="number"
          value={String(settings.file_upload_limit_in_mb)}
          onChange={(e) => onChange({ ...settings, file_upload_limit_in_mb: Number(e.target.value) })}
        />
        <Input
          label="Max Request Body (KB)"
          type="number"
          value={String(settings.max_request_body_size_in_kb)}
          onChange={(e) => onChange({ ...settings, max_request_body_size_in_kb: Number(e.target.value) })}
        />
      </div>
    </section>
  );
}

// ─── Custom Rules Section ─────────────────────────────────────────────────────

function CustomRulesSection({
  rules,
  onChange,
}: {
  rules: WafCustomRule[];
  onChange: (rules: WafCustomRule[]) => void;
}) {
  const [addOpen, setAddOpen] = useState(false);
  const [editRule, setEditRule] = useState<{ rule: WafCustomRule; index: number } | null>(null);

  function handleAdd(rule: WafCustomRule) {
    onChange([...rules, rule]);
  }

  function handleEdit(rule: WafCustomRule, i: number) {
    const next = [...rules];
    next[i] = rule;
    onChange(next);
  }

  function handleDelete(i: number) {
    onChange(rules.filter((_, j) => j !== i));
  }

  return (
    <section className="bg-gray-900 border border-gray-700/60 rounded-xl p-5 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wide">Custom Rules</h3>
        <Button variant="ghost" size="sm" icon={<Plus size={13} />} onClick={() => setAddOpen(true)}>
          Add Rule
        </Button>
      </div>

      {rules.length === 0 && (
        <p className="text-xs text-gray-600 italic">No custom rules.</p>
      )}

      {rules.length > 0 && (
        <div className="rounded-lg border border-gray-700/60 overflow-hidden">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-700/60 bg-gray-800/40">
                <th className="text-left px-3 py-2 text-gray-400 font-medium">Name</th>
                <th className="text-left px-3 py-2 text-gray-400 font-medium">Priority</th>
                <th className="text-left px-3 py-2 text-gray-400 font-medium">Action</th>
                <th className="text-left px-3 py-2 text-gray-400 font-medium">Conditions</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-700/40">
              {rules.map((rule, i) => (
                <tr key={i} className="group hover:bg-gray-800/30">
                  <td className="px-3 py-2 font-mono text-gray-200">{rule.name}</td>
                  <td className="px-3 py-2 text-gray-400">{rule.priority}</td>
                  <td className="px-3 py-2">
                    <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${
                      rule.action === 'Block' ? 'bg-red-900/40 text-red-300' :
                      rule.action === 'Allow' ? 'bg-green-900/40 text-green-300' :
                      'bg-yellow-900/40 text-yellow-300'
                    }`}>
                      {rule.action}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-gray-500">{rule.match_conditions.length}</td>
                  <td className="px-3 py-2 text-right">
                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100">
                      <button
                        onClick={() => setEditRule({ rule, index: i })}
                        className="p-1 text-gray-500 hover:text-brand-400 rounded"
                        title="Edit rule"
                      >
                        <Pencil size={12} />
                      </button>
                      <button
                        onClick={() => handleDelete(i)}
                        className="p-1 text-gray-500 hover:text-red-400 rounded"
                        title="Delete rule"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {addOpen && (
        <WafCustomRuleModal
          open={addOpen}
          onClose={() => setAddOpen(false)}
          onSave={handleAdd}
        />
      )}
      {editRule && (
        <WafCustomRuleModal
          open={!!editRule}
          onClose={() => setEditRule(null)}
          onSave={(rule) => handleEdit(rule, editRule.index)}
          existing={editRule.rule}
        />
      )}
    </section>
  );
}

// ─── Exclusion Row ────────────────────────────────────────────────────────────

function ExclusionRow({
  excl,
  onUpdate,
  onDelete,
}: {
  excl: WafExclusion;
  onUpdate: (e: WafExclusion) => void;
  onDelete: () => void;
}) {
  const [expanded, setExpanded] = useState(false);

  function toggleRuleSet() {
    if (excl.excluded_rule_set) {
      onUpdate({ ...excl, excluded_rule_set: undefined });
    } else {
      onUpdate({
        ...excl,
        excluded_rule_set: { type: 'OWASP', version: '3.2', rule_groups: [] },
      });
    }
  }

  return (
    <div className="border border-gray-700/60 rounded-lg p-3 space-y-2">
      <div className="flex items-center gap-2">
        <button onClick={() => setExpanded(!expanded)} className="text-gray-500 hover:text-gray-300">
          {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        </button>
        <span className="text-xs text-gray-400 font-mono flex-1">
          {excl.match_variable} / {excl.selector || '—'} / {excl.selector_match_operator}
        </span>
        <button onClick={onDelete} className="p-1 text-gray-600 hover:text-red-400">
          <Trash2 size={12} />
        </button>
      </div>

      {expanded && (
        <div className="space-y-2 pl-5">
          <div className="grid grid-cols-3 gap-2">
            <Select
              label="Match Variable"
              value={excl.match_variable}
              options={MATCH_VARIABLE_OPTS}
              onChange={(e) => onUpdate({ ...excl, match_variable: e.target.value })}
            />
            <Input
              label="Selector"
              value={excl.selector}
              onChange={(e) => onUpdate({ ...excl, selector: e.target.value })}
              placeholder="e.g. x-header-name"
            />
            <Select
              label="Selector Operator"
              value={excl.selector_match_operator}
              options={SELECTOR_OPERATOR_OPTS}
              onChange={(e) => onUpdate({ ...excl, selector_match_operator: e.target.value })}
            />
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs text-gray-400">Exclude specific rule set</label>
            <Toggle value={!!excl.excluded_rule_set} onChange={toggleRuleSet} />
          </div>

          {excl.excluded_rule_set && (
            <ExcludedRuleSetEditor
              rs={excl.excluded_rule_set}
              onChange={(rs) => onUpdate({ ...excl, excluded_rule_set: rs })}
            />
          )}
        </div>
      )}
    </div>
  );
}

// ─── Excluded Rule Set Editor ─────────────────────────────────────────────────

function ExcludedRuleSetEditor({
  rs,
  onChange,
}: {
  rs: WafExcludedRuleSet;
  onChange: (rs: WafExcludedRuleSet) => void;
}) {
  function addGroup() {
    onChange({ ...rs, rule_groups: [...(rs.rule_groups ?? []), { rule_group_name: '', excluded_rules: [] }] });
  }

  function updateGroup(i: number, rg: { rule_group_name: string; excluded_rules?: string[] }) {
    const next = [...(rs.rule_groups ?? [])];
    next[i] = rg;
    onChange({ ...rs, rule_groups: next });
  }

  function removeGroup(i: number) {
    onChange({ ...rs, rule_groups: (rs.rule_groups ?? []).filter((_, j) => j !== i) });
  }

  return (
    <div className="border border-gray-700/40 rounded p-2 space-y-2 bg-gray-800/30">
      <div className="grid grid-cols-2 gap-2">
        <Input label="Type" value={rs.type} onChange={(e) => onChange({ ...rs, type: e.target.value })} />
        <Input label="Version" value={rs.version} onChange={(e) => onChange({ ...rs, version: e.target.value })} />
      </div>
      <div>
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs text-gray-400">Rule Groups</span>
          <button onClick={addGroup} className="text-xs text-brand-400 hover:text-brand-300 flex items-center gap-1">
            <Plus size={10} /> Add group
          </button>
        </div>
        {(rs.rule_groups ?? []).map((rg, i) => (
          <div key={i} className="flex gap-2 items-start mb-1">
            <Input
              value={rg.rule_group_name}
              onChange={(e) => updateGroup(i, { ...rg, rule_group_name: e.target.value })}
              placeholder="Rule group name"
            />
            <Input
              value={(rg.excluded_rules ?? []).join(', ')}
              onChange={(e) => updateGroup(i, { ...rg, excluded_rules: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })}
              placeholder="Rule IDs (comma-separated)"
            />
            <button onClick={() => removeGroup(i)} className="mt-1 p-1 text-gray-600 hover:text-red-400">
              <Trash2 size={12} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Managed Rules Exclusions ─────────────────────────────────────────────────

function ExclusionsSection({
  exclusions,
  onChange,
}: {
  exclusions: WafExclusion[];
  onChange: (e: WafExclusion[]) => void;
}) {
  function addExclusion() {
    onChange([...exclusions, { match_variable: 'RequestHeaderNames', selector: '', selector_match_operator: 'Equals' }]);
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Exclusions</h4>
        <button onClick={addExclusion} className="text-xs text-brand-400 hover:text-brand-300 flex items-center gap-1">
          <Plus size={11} /> Add exclusion
        </button>
      </div>
      {exclusions.length === 0 && <p className="text-xs text-gray-600 italic">No exclusions.</p>}
      {exclusions.map((excl, i) => (
        <ExclusionRow
          key={i}
          excl={excl}
          onUpdate={(e) => { const next = [...exclusions]; next[i] = e; onChange(next); }}
          onDelete={() => onChange(exclusions.filter((_, j) => j !== i))}
        />
      ))}
    </div>
  );
}

// ─── Rule Override Row ────────────────────────────────────────────────────────

function RuleOverrideRow({
  override,
  onUpdate,
  onDelete,
}: {
  override: WafRuleOverride;
  onUpdate: (r: WafRuleOverride) => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <input
        className="w-24 bg-gray-800 border border-gray-600 rounded px-2 py-1 text-xs text-white focus:outline-none"
        value={override.id}
        onChange={(e) => onUpdate({ ...override, id: e.target.value })}
        placeholder="Rule ID"
      />
      <label className="flex items-center gap-1 text-xs text-gray-400 cursor-pointer">
        <input
          type="checkbox"
          checked={override.enabled}
          onChange={(e) => onUpdate({ ...override, enabled: e.target.checked })}
          className="w-3.5 h-3.5"
        />
        Enabled
      </label>
      <select
        className="bg-gray-800 border border-gray-600 rounded px-2 py-1 text-xs text-white focus:outline-none"
        value={override.action}
        onChange={(e) => onUpdate({ ...override, action: e.target.value as WafRuleOverride['action'] })}
      >
        {RULE_OVERRIDE_ACTION_OPTS.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <button onClick={onDelete} className="p-1 text-gray-600 hover:text-red-400">
        <Trash2 size={12} />
      </button>
    </div>
  );
}

// ─── Rule Group Override Editor ───────────────────────────────────────────────

function RuleGroupOverrideEditor({
  override,
  onUpdate,
  onDelete,
}: {
  override: WafRuleGroupOverride;
  onUpdate: (r: WafRuleGroupOverride) => void;
  onDelete: () => void;
}) {
  const [expanded, setExpanded] = useState(false);

  function addRule() {
    onUpdate({ ...override, rules: [...(override.rules ?? []), { id: '', enabled: true, action: 'Log' }] });
  }

  function updateRule(i: number, r: WafRuleOverride) {
    const next = [...(override.rules ?? [])];
    next[i] = r;
    onUpdate({ ...override, rules: next });
  }

  function removeRule(i: number) {
    onUpdate({ ...override, rules: (override.rules ?? []).filter((_, j) => j !== i) });
  }

  return (
    <div className="border border-gray-700/40 rounded p-2 space-y-2">
      <div className="flex items-center gap-2">
        <button onClick={() => setExpanded(!expanded)} className="text-gray-500 hover:text-gray-300">
          {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        </button>
        <input
          className="flex-1 bg-transparent border-none text-xs text-gray-300 font-mono focus:outline-none focus:bg-gray-800 rounded px-1"
          value={override.rule_group_name}
          onChange={(e) => onUpdate({ ...override, rule_group_name: e.target.value })}
          placeholder="Rule group name"
        />
        <span className="text-xs text-gray-600">{(override.rules ?? []).length} rules</span>
        <button onClick={onDelete} className="p-1 text-gray-600 hover:text-red-400">
          <Trash2 size={12} />
        </button>
      </div>

      {expanded && (
        <div className="pl-5 space-y-1">
          {(override.rules ?? []).map((r, i) => (
            <RuleOverrideRow
              key={i}
              override={r}
              onUpdate={(updated) => updateRule(i, updated)}
              onDelete={() => removeRule(i)}
            />
          ))}
          <button onClick={addRule} className="text-xs text-brand-400 hover:text-brand-300 flex items-center gap-1">
            <Plus size={10} /> Add rule override
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Rule Set Row ─────────────────────────────────────────────────────────────

function RuleSetRow({
  rs,
  onUpdate,
  onDelete,
}: {
  rs: WafRuleSet;
  onUpdate: (r: WafRuleSet) => void;
  onDelete: () => void;
}) {
  const [expanded, setExpanded] = useState(false);

  function addGroupOverride() {
    onUpdate({ ...rs, rule_group_overrides: [...(rs.rule_group_overrides ?? []), { rule_group_name: '', rules: [] }] });
  }

  function updateGroupOverride(i: number, g: WafRuleGroupOverride) {
    const next = [...(rs.rule_group_overrides ?? [])];
    next[i] = g;
    onUpdate({ ...rs, rule_group_overrides: next });
  }

  function removeGroupOverride(i: number) {
    onUpdate({ ...rs, rule_group_overrides: (rs.rule_group_overrides ?? []).filter((_, j) => j !== i) });
  }

  return (
    <div className="border border-gray-700/60 rounded-lg p-3 space-y-2">
      <div className="flex items-center gap-2">
        <button onClick={() => setExpanded(!expanded)} className="text-gray-500 hover:text-gray-300">
          {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        </button>
        <span className="text-xs font-medium text-gray-300 flex-1">
          {rs.type} {rs.version}
        </span>
        <button onClick={onDelete} className="p-1 text-gray-600 hover:text-red-400">
          <Trash2 size={12} />
        </button>
      </div>

      {expanded && (
        <div className="pl-5 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <Input label="Type" value={rs.type} onChange={(e) => onUpdate({ ...rs, type: e.target.value })} />
            <Input label="Version" value={rs.version} onChange={(e) => onUpdate({ ...rs, version: e.target.value })} />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-gray-400">Rule Group Overrides</span>
              <button onClick={addGroupOverride} className="text-xs text-brand-400 hover:text-brand-300 flex items-center gap-1">
                <Plus size={10} /> Add group override
              </button>
            </div>
            {(rs.rule_group_overrides ?? []).map((g, i) => (
              <RuleGroupOverrideEditor
                key={i}
                override={g}
                onUpdate={(updated) => updateGroupOverride(i, updated)}
                onDelete={() => removeGroupOverride(i)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Managed Rules Section ────────────────────────────────────────────────────

function ManagedRulesSection({
  config,
  onChange,
}: {
  config: WafPolicyConfig;
  onChange: (c: WafPolicyConfig) => void;
}) {
  const managed = config.managed_rules ?? { exclusions: [], rule_sets: [] };
  const exclusions = managed.exclusions ?? [];
  const ruleSets = managed.rule_sets ?? [];

  function setExclusions(e: WafExclusion[]) {
    onChange({ ...config, managed_rules: { ...managed, exclusions: e } });
  }

  function setRuleSets(rs: WafRuleSet[]) {
    onChange({ ...config, managed_rules: { ...managed, rule_sets: rs } });
  }

  function addRuleSet() {
    setRuleSets([...ruleSets, { type: 'OWASP', version: '3.2', rule_group_overrides: [] }]);
  }

  return (
    <section className="bg-gray-900 border border-gray-700/60 rounded-xl p-5 space-y-4">
      <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wide">Managed Rules</h3>

      <ExclusionsSection exclusions={exclusions} onChange={setExclusions} />

      <div className="border-t border-gray-800 pt-4 space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Rule Sets</h4>
          <button onClick={addRuleSet} className="text-xs text-brand-400 hover:text-brand-300 flex items-center gap-1">
            <Plus size={11} /> Add rule set
          </button>
        </div>
        {ruleSets.length === 0 && <p className="text-xs text-gray-600 italic">No rule sets.</p>}
        {ruleSets.map((rs, i) => (
          <RuleSetRow
            key={i}
            rs={rs}
            onUpdate={(updated) => {
              const next = [...ruleSets];
              next[i] = updated;
              setRuleSets(next);
            }}
            onDelete={() => setRuleSets(ruleSets.filter((_, j) => j !== i))}
          />
        ))}
      </div>
    </section>
  );
}

// ─── Main Panel ───────────────────────────────────────────────────────────────

export function WafPolicyPanel({ envKey, state, onRefresh, loading }: Props) {
  const { setWafState } = useWafPolicyStore();
  const [config, setConfig] = useState<WafPolicyConfig>(state.config);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const handleChange = useCallback((updated: WafPolicyConfig) => {
    setConfig(updated);
    setDirty(true);
  }, []);

  async function handleSave() {
    setSaving(true);
    try {
      const updated = await api.saveWafPolicy(envKey, config);
      setWafState(updated);
      setConfig(updated.config);
      setDirty(false);
      toast.success('WAF policy saved');
    } catch {
      toast.error('Failed to save WAF policy');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-3xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-white">WAF Policy</h2>
            <p className="text-xs text-gray-500 mt-0.5">Global WAF policy applied to the Application Gateway</p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              icon={<RefreshCw size={13} className={loading ? 'animate-spin' : ''} />}
              onClick={onRefresh}
              disabled={loading || saving}
            >
              Refresh
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Save size={13} />}
              onClick={handleSave}
              loading={saving}
              disabled={!dirty}
            >
              Save
            </Button>
          </div>
        </div>

        <PolicySettingsSection
          settings={config.policy_settings}
          onChange={(s) => handleChange({ ...config, policy_settings: s })}
        />

        <CustomRulesSection
          rules={config.custom_rules ?? []}
          onChange={(rules) => handleChange({ ...config, custom_rules: rules })}
        />

        <ManagedRulesSection
          config={config}
          onChange={handleChange}
        />

        {state.lastModified && (
          <p className="text-xs text-gray-600 text-right">
            Last modified: {new Date(state.lastModified).toLocaleString()}
            {state.lastModifiedBy && ` by ${state.lastModifiedBy}`}
          </p>
        )}
      </div>
    </div>
  );
}
