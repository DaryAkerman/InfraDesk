import { useState, useEffect } from 'react';
import { Plus, Trash2, Pencil } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import { Select } from '../ui/Select';
import type {
  AppGwEntry,
  AppGwListener,
  AppGwListenerWaf,
  AppGwListenerWafExclusion,
  AppGwRoutingRule,
  AppGwProbe,
  AppGwRewriteRuleSet,
  AppGwRewriteRule,
  AppGwHeaderConfig,
} from '../../types/appgw';
import type { WafCustomRule } from '../../types/wafPolicy';
import { WafCustomRuleModal } from './WafCustomRuleModal';

// ─── Types ────────────────────────────────────────────────────────────────────

type TabKey = 'pool' | 'settings' | 'listeners' | 'rules' | 'probe' | 'rewrite';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'pool',      label: 'Backend Pool' },
  { key: 'settings',  label: 'HTTP Settings' },
  { key: 'listeners', label: 'Listeners' },
  { key: 'rules',     label: 'Routing Rules' },
  { key: 'probe',     label: 'Probe' },
  { key: 'rewrite',   label: 'Rewrite' },
];

interface Props {
  open: boolean;
  onClose: () => void;
  existingEntries: AppGwEntry[];
  onSave: (entry: AppGwEntry) => Promise<void>;
  initialEntry?: AppGwEntry;
  mode: 'create' | 'edit';
}

// ─── Defaults ─────────────────────────────────────────────────────────────────

function defaultEntry(): AppGwEntry {
  return {
    key: '',
    backend_address_pool: { name: '', fqdns: [], ip_addresses: [] },
    backend_http_settings: { name: '', protocol: 'Https', port: 443 },
    listeners: [{ name: '', protocol: 'Https', host_names: [''] }],
    request_routing_rules: [{ name: '', http_listener_name: '', priority: 1 }],
  };
}

function defaultProbe(): AppGwProbe {
  return {
    name: '',
    protocol: 'Https',
    path: '/',
    interval: 30,
    timeout: 20,
    unhealthy_threshold: 3,
    pick_host_name_from_backend_http_settings: true,
    match: { status_code: ['200-400'] },
  };
}

function defaultRewriteRuleSet(): AppGwRewriteRuleSet {
  return {
    name: '',
    rewrite_rules: [{ name: '', rule_sequence: 1, response_header_config: [] }],
  };
}

// ─── Validation ───────────────────────────────────────────────────────────────

interface Errors {
  [field: string]: string;
}

function validate(entry: AppGwEntry, existingEntries: AppGwEntry[], mode: 'create' | 'edit'): Errors {
  const errs: Errors = {};

  if (!entry.key) {
    errs.key = 'Key is required';
  } else if (!/^[a-zA-Z0-9][a-zA-Z0-9\-_]*$/.test(entry.key)) {
    errs.key = 'Key must start with a letter/digit and contain only letters, digits, hyphens, underscores';
  } else if (mode === 'create' && existingEntries.some((e) => e.key === entry.key)) {
    errs.key = `Entry "${entry.key}" already exists`;
  }

  if (!entry.backend_address_pool.name) errs['pool.name'] = 'Pool name is required';
  const hasFqdns = (entry.backend_address_pool.fqdns ?? []).filter(Boolean).length > 0;
  const hasIps = (entry.backend_address_pool.ip_addresses ?? []).filter(Boolean).length > 0;
  if (!hasFqdns && !hasIps) errs['pool.targets'] = 'At least one FQDN or IP address is required';

  if (!entry.backend_http_settings.name) errs['settings.name'] = 'Settings name is required';
  const port = entry.backend_http_settings.port;
  if (!Number.isInteger(port) || port < 1 || port > 65535) errs['settings.port'] = 'Port must be 1–65535';

  if (entry.listeners.length === 0) {
    errs['listeners'] = 'At least one listener is required';
  } else {
    entry.listeners.forEach((l, i) => {
      if (!l.name) errs[`listener.${i}.name`] = 'Listener name is required';
      if (!l.host_names.filter(Boolean).length) errs[`listener.${i}.host_names`] = 'At least one hostname is required';
    });
  }

  const listenerNames = new Set(entry.listeners.map((l) => l.name).filter(Boolean));
  if (entry.request_routing_rules.length === 0) {
    errs['rules'] = 'At least one routing rule is required';
  } else {
    entry.request_routing_rules.forEach((r, i) => {
      if (!r.name) errs[`rule.${i}.name`] = 'Rule name is required';
      if (!r.http_listener_name) errs[`rule.${i}.listener`] = 'Listener is required';
      else if (!listenerNames.has(r.http_listener_name)) errs[`rule.${i}.listener`] = `Listener "${r.http_listener_name}" not found in listeners`;
      if (!Number.isInteger(r.priority) || r.priority < 1) errs[`rule.${i}.priority`] = 'Priority must be a positive integer';
    });
    // Cross-entry priority check
    const usedPriorities = new Map<number, string>();
    for (const e of existingEntries) {
      if (e.key === entry.key) continue;
      for (const r of e.request_routing_rules) usedPriorities.set(r.priority, e.key);
    }
    entry.request_routing_rules.forEach((r, i) => {
      if (usedPriorities.has(r.priority)) {
        errs[`rule.${i}.priority`] = `Priority ${r.priority} already used by "${usedPriorities.get(r.priority)}"`;
      }
    });
  }

  if (entry.probe) {
    if (!entry.probe.name) errs['probe.name'] = 'Probe name is required';
    if (!entry.probe.host && !entry.probe.pick_host_name_from_backend_http_settings) {
      errs['probe.host'] = 'Either Host or "Pick host name from backend HTTP settings" must be set';
    }
    if (!entry.probe.path.startsWith('/')) errs['probe.path'] = 'Path must start with /';
    if (!Number.isInteger(entry.probe.interval) || entry.probe.interval < 1 || entry.probe.interval > 3600)
      errs['probe.interval'] = 'Interval must be 1–3600';
    if (!Number.isInteger(entry.probe.timeout) || entry.probe.timeout < 1)
      errs['probe.timeout'] = 'Timeout must be a positive integer';
    if (entry.probe.timeout >= entry.probe.interval)
      errs['probe.timeout'] = 'Timeout must be less than the interval';
    if (!Number.isInteger(entry.probe.unhealthy_threshold) || entry.probe.unhealthy_threshold < 1 || entry.probe.unhealthy_threshold > 20)
      errs['probe.threshold'] = 'Threshold must be 1–20';
  }

  if (entry.rewrite_rule_set) {
    if (!entry.rewrite_rule_set.name) errs['rewrite.name'] = 'Rewrite rule set name is required';
    entry.rewrite_rule_set.rewrite_rules.forEach((r, i) => {
      if (!r.name) errs[`rewrite.rule.${i}.name`] = 'Rule name is required';
      if (!Number.isInteger(r.rule_sequence) || r.rule_sequence < 1)
        errs[`rewrite.rule.${i}.seq`] = 'Sequence must be a positive integer';
    });
  }

  return errs;
}

// ─── Helper: Array row input ─────────────────────────────────────────────────

interface ArrayRowsProps {
  values: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  error?: string;
}

function ArrayRows({ values, onChange, placeholder, error }: ArrayRowsProps) {
  function update(i: number, v: string) {
    const next = [...values];
    next[i] = v;
    onChange(next);
  }
  function add() { onChange([...values, '']); }
  function remove(i: number) { onChange(values.filter((_, idx) => idx !== i)); }

  return (
    <div className="space-y-1.5">
      {values.map((v, i) => (
        <div key={i} className="flex gap-2">
          <input
            value={v}
            onChange={(e) => update(i, e.target.value)}
            placeholder={placeholder}
            className="flex-1 bg-gray-800 border border-gray-600 rounded-lg px-3 py-1.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
          <button
            type="button"
            onClick={() => remove(i)}
            className="p-1.5 text-gray-500 hover:text-red-400 transition-colors"
          >
            <Trash2 size={13} />
          </button>
        </div>
      ))}
      {error && <p className="text-xs text-red-400">{error}</p>}
      <button
        type="button"
        onClick={add}
        className="flex items-center gap-1 text-xs text-brand-400 hover:text-brand-300 transition-colors"
      >
        <Plus size={11} /> Add
      </button>
    </div>
  );
}

// ─── Main Modal ───────────────────────────────────────────────────────────────

export function AppGwEntryModal({ open, onClose, existingEntries, onSave, initialEntry, mode }: Props) {
  const [activeTab, setActiveTab] = useState<TabKey>('pool');
  const [entry, setEntry] = useState<AppGwEntry>(defaultEntry());
  const [hasProbe, setHasProbe] = useState(false);
  const [hasRewrite, setHasRewrite] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [customRuleModal, setCustomRuleModal] = useState<{ listenerIdx: number; ruleIdx?: number } | null>(null);

  useEffect(() => {
    if (open) {
      if (initialEntry) {
        setEntry(JSON.parse(JSON.stringify(initialEntry)));
        setHasProbe(!!initialEntry.probe);
        setHasRewrite(!!initialEntry.rewrite_rule_set);
      } else {
        setEntry(defaultEntry());
        setHasProbe(false);
        setHasRewrite(false);
      }
      setErrors({});
      setActiveTab('pool');
    }
  }, [open, initialEntry]);

  function update(path: string, value: unknown) {
    setEntry((prev) => {
      const next = JSON.parse(JSON.stringify(prev)) as AppGwEntry;
      const parts = path.split('.');
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let obj: any = next;
      for (let i = 0; i < parts.length - 1; i++) obj = obj[parts[i]];
      obj[parts[parts.length - 1]] = value;
      return next;
    });
  }

  function updateListener(i: number, patch: Partial<AppGwListener>) {
    setEntry((prev) => {
      const listeners = [...prev.listeners];
      listeners[i] = { ...listeners[i], ...patch };
      return { ...prev, listeners };
    });
  }

  function addListener() {
    setEntry((prev) => ({
      ...prev,
      listeners: [...prev.listeners, { name: '', protocol: 'Https', host_names: [''] }],
    }));
  }

  function removeListener(i: number) {
    setEntry((prev) => ({ ...prev, listeners: prev.listeners.filter((_, idx) => idx !== i) }));
  }

  function updateListenerWaf(i: number, patch: Partial<AppGwListenerWaf>) {
    setEntry((prev) => {
      const listeners = [...prev.listeners];
      listeners[i] = { ...listeners[i], waf: { ...(listeners[i].waf ?? {}), ...patch } };
      return { ...prev, listeners };
    });
  }

  function toggleListenerWaf(i: number, enabled: boolean) {
    setEntry((prev) => {
      const listeners = [...prev.listeners];
      listeners[i] = { ...listeners[i], waf: enabled ? { mode: 'Prevention', owasp_version: '3.2' } : undefined };
      return { ...prev, listeners };
    });
  }

  function addDisabledRule(i: number) {
    setEntry((prev) => {
      const listeners = [...prev.listeners];
      const waf = listeners[i].waf ?? { mode: 'Prevention', owasp_version: '3.2' };
      listeners[i] = { ...listeners[i], waf: { ...waf, disabled_rules: { ...(waf.disabled_rules ?? {}), '': [] } } };
      return { ...prev, listeners };
    });
  }

  function updateDisabledRule(listenerIdx: number, oldGroup: string, newGroup: string, ids: number[]) {
    setEntry((prev) => {
      const listeners = [...prev.listeners];
      const waf = listeners[listenerIdx].waf!;
      const dr = { ...(waf.disabled_rules ?? {}) };
      if (oldGroup !== newGroup) delete dr[oldGroup];
      dr[newGroup] = ids;
      listeners[listenerIdx] = { ...listeners[listenerIdx], waf: { ...waf, disabled_rules: dr } };
      return { ...prev, listeners };
    });
  }

  function removeDisabledRule(listenerIdx: number, group: string) {
    setEntry((prev) => {
      const listeners = [...prev.listeners];
      const waf = listeners[listenerIdx].waf!;
      const dr = { ...(waf.disabled_rules ?? {}) };
      delete dr[group];
      listeners[listenerIdx] = { ...listeners[listenerIdx], waf: { ...waf, disabled_rules: dr } };
      return { ...prev, listeners };
    });
  }

  function addExclusion(i: number) {
    setEntry((prev) => {
      const listeners = [...prev.listeners];
      const waf = listeners[i].waf ?? { mode: 'Prevention', owasp_version: '3.2' };
      const newEx: AppGwListenerWafExclusion = { match_variable: 'RequestHeaderNames', selector: '', selector_match_operator: 'Equals' };
      listeners[i] = { ...listeners[i], waf: { ...waf, exclusions: [...(waf.exclusions ?? []), newEx] } };
      return { ...prev, listeners };
    });
  }

  function updateExclusion(listenerIdx: number, exIdx: number, patch: Partial<AppGwListenerWafExclusion>) {
    setEntry((prev) => {
      const listeners = [...prev.listeners];
      const waf = listeners[listenerIdx].waf!;
      const exclusions = [...(waf.exclusions ?? [])];
      exclusions[exIdx] = { ...exclusions[exIdx], ...patch };
      listeners[listenerIdx] = { ...listeners[listenerIdx], waf: { ...waf, exclusions } };
      return { ...prev, listeners };
    });
  }

  function removeExclusion(listenerIdx: number, exIdx: number) {
    setEntry((prev) => {
      const listeners = [...prev.listeners];
      const waf = listeners[listenerIdx].waf!;
      listeners[listenerIdx] = { ...listeners[listenerIdx], waf: { ...waf, exclusions: (waf.exclusions ?? []).filter((_, idx) => idx !== exIdx) } };
      return { ...prev, listeners };
    });
  }

  function addListenerCustomRule(listenerIdx: number, rule: WafCustomRule) {
    setEntry((prev) => {
      const listeners = [...prev.listeners];
      const waf = listeners[listenerIdx].waf!;
      listeners[listenerIdx] = { ...listeners[listenerIdx], waf: { ...waf, custom_rules: [...(waf.custom_rules ?? []), rule] } };
      return { ...prev, listeners };
    });
  }

  function updateListenerCustomRule(listenerIdx: number, ruleIdx: number, rule: WafCustomRule) {
    setEntry((prev) => {
      const listeners = [...prev.listeners];
      const waf = listeners[listenerIdx].waf!;
      const custom_rules = [...(waf.custom_rules ?? [])];
      custom_rules[ruleIdx] = rule;
      listeners[listenerIdx] = { ...listeners[listenerIdx], waf: { ...waf, custom_rules } };
      return { ...prev, listeners };
    });
  }

  function removeListenerCustomRule(listenerIdx: number, ruleIdx: number) {
    setEntry((prev) => {
      const listeners = [...prev.listeners];
      const waf = listeners[listenerIdx].waf!;
      listeners[listenerIdx] = { ...listeners[listenerIdx], waf: { ...waf, custom_rules: (waf.custom_rules ?? []).filter((_, idx) => idx !== ruleIdx) } };
      return { ...prev, listeners };
    });
  }

  function updateRule(i: number, patch: Partial<AppGwRoutingRule>) {
    setEntry((prev) => {
      const rules = [...prev.request_routing_rules];
      rules[i] = { ...rules[i], ...patch };
      return { ...prev, request_routing_rules: rules };
    });
  }

  function addRule() {
    const maxPriority = Math.max(0, ...entry.request_routing_rules.map((r) => r.priority));
    setEntry((prev) => ({
      ...prev,
      request_routing_rules: [...prev.request_routing_rules, { name: '', http_listener_name: '', priority: maxPriority + 1 }],
    }));
  }

  function removeRule(i: number) {
    setEntry((prev) => ({ ...prev, request_routing_rules: prev.request_routing_rules.filter((_, idx) => idx !== i) }));
  }

  function updateProbe(patch: Partial<AppGwProbe>) {
    setEntry((prev) => ({ ...prev, probe: { ...(prev.probe ?? defaultProbe()), ...patch } }));
  }

  function updateRewriteRule(ruleIdx: number, patch: Partial<AppGwRewriteRule>) {
    setEntry((prev) => {
      const rws = prev.rewrite_rule_set ?? defaultRewriteRuleSet();
      const rules = [...rws.rewrite_rules];
      rules[ruleIdx] = { ...rules[ruleIdx], ...patch };
      return { ...prev, rewrite_rule_set: { ...rws, rewrite_rules: rules } };
    });
  }

  function addRewriteRule() {
    setEntry((prev) => {
      const rws = prev.rewrite_rule_set ?? defaultRewriteRuleSet();
      const maxSeq = Math.max(0, ...rws.rewrite_rules.map((r) => r.rule_sequence));
      return {
        ...prev,
        rewrite_rule_set: {
          ...rws,
          rewrite_rules: [...rws.rewrite_rules, { name: '', rule_sequence: maxSeq + 1, response_header_config: [] }],
        },
      };
    });
  }

  function removeRewriteRule(i: number) {
    setEntry((prev) => {
      const rws = prev.rewrite_rule_set!;
      return { ...prev, rewrite_rule_set: { ...rws, rewrite_rules: rws.rewrite_rules.filter((_, idx) => idx !== i) } };
    });
  }

  function updateHeader(ruleIdx: number, hIdx: number, patch: Partial<AppGwHeaderConfig>) {
    setEntry((prev) => {
      const rws = prev.rewrite_rule_set!;
      const rules = [...rws.rewrite_rules];
      const headers = [...rules[ruleIdx].response_header_config];
      headers[hIdx] = { ...headers[hIdx], ...patch };
      rules[ruleIdx] = { ...rules[ruleIdx], response_header_config: headers };
      return { ...prev, rewrite_rule_set: { ...rws, rewrite_rules: rules } };
    });
  }

  function addHeader(ruleIdx: number) {
    setEntry((prev) => {
      const rws = prev.rewrite_rule_set!;
      const rules = [...rws.rewrite_rules];
      rules[ruleIdx] = {
        ...rules[ruleIdx],
        response_header_config: [...rules[ruleIdx].response_header_config, { header_name: '', header_value: '' }],
      };
      return { ...prev, rewrite_rule_set: { ...rws, rewrite_rules: rules } };
    });
  }

  function removeHeader(ruleIdx: number, hIdx: number) {
    setEntry((prev) => {
      const rws = prev.rewrite_rule_set!;
      const rules = [...rws.rewrite_rules];
      rules[ruleIdx] = {
        ...rules[ruleIdx],
        response_header_config: rules[ruleIdx].response_header_config.filter((_, i) => i !== hIdx),
      };
      return { ...prev, rewrite_rule_set: { ...rws, rewrite_rules: rules } };
    });
  }

  async function handleSave() {
    // Build final entry including probe/rewrite toggles
    const finalEntry: AppGwEntry = {
      ...entry,
      backend_address_pool: {
        ...entry.backend_address_pool,
        fqdns: (entry.backend_address_pool.fqdns ?? []).filter(Boolean),
        ip_addresses: (entry.backend_address_pool.ip_addresses ?? []).filter(Boolean),
      },
      listeners: entry.listeners.map((l) => ({
        ...l,
        host_names: l.host_names.filter(Boolean),
      })),
      probe: hasProbe ? (entry.probe ?? defaultProbe()) : undefined,
      rewrite_rule_set: hasRewrite ? (entry.rewrite_rule_set ?? defaultRewriteRuleSet()) : undefined,
    };

    const errs = validate(finalEntry, existingEntries, mode);
    setErrors(errs);

    // Navigate to first tab with error
    if (Object.keys(errs).length > 0) {
      const firstErrKey = Object.keys(errs)[0];
      if (firstErrKey === 'key' || firstErrKey.startsWith('pool')) setActiveTab('pool');
      else if (firstErrKey.startsWith('settings')) setActiveTab('settings');
      else if (firstErrKey.startsWith('listener')) setActiveTab('listeners');
      else if (firstErrKey.startsWith('rule')) setActiveTab('rules');
      else if (firstErrKey.startsWith('probe')) setActiveTab('probe');
      else if (firstErrKey.startsWith('rewrite')) setActiveTab('rewrite');
      return;
    }

    setSaving(true);
    try {
      await onSave(finalEntry);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  const listenerNameOptions = entry.listeners
    .map((l) => l.name)
    .filter(Boolean)
    .map((n) => ({ value: n, label: n }));

  // ─── Tabs content ───────────────────────────────────────────────────────────

  function renderPool() {
    return (
      <div className="space-y-4">
        <Input
          label="Pool Name"
          value={entry.backend_address_pool.name}
          onChange={(e) => update('backend_address_pool.name', e.target.value)}
          error={errors['pool.name']}
          placeholder="e.g. cyberfront-front"
        />
        <div>
          <label className="text-sm font-medium text-gray-300 mb-1.5 block">FQDNs</label>
          <ArrayRows
            values={entry.backend_address_pool.fqdns ?? []}
            onChange={(v) => update('backend_address_pool.fqdns', v)}
            placeholder="e.g. app.azurewebsites.net"
          />
        </div>
        <div>
          <label className="text-sm font-medium text-gray-300 mb-1.5 block">IP Addresses</label>
          <ArrayRows
            values={entry.backend_address_pool.ip_addresses ?? []}
            onChange={(v) => update('backend_address_pool.ip_addresses', v)}
            placeholder="e.g. 10.127.13.148"
          />
        </div>
        {errors['pool.targets'] && <p className="text-xs text-red-400">{errors['pool.targets']}</p>}
      </div>
    );
  }

  function renderSettings() {
    const s = entry.backend_http_settings;
    return (
      <div className="space-y-4">
        <Input
          label="Settings Name"
          value={s.name}
          onChange={(e) => update('backend_http_settings.name', e.target.value)}
          error={errors['settings.name']}
          placeholder="e.g. settings-cyberfront-front"
        />
        <div className="grid grid-cols-2 gap-3">
          <Select
            label="Protocol"
            value={s.protocol}
            onChange={(e) => update('backend_http_settings.protocol', e.target.value)}
            options={[{ value: 'Https', label: 'HTTPS' }, { value: 'Http', label: 'HTTP' }]}
          />
          <Input
            label="Port"
            type="number"
            value={String(s.port)}
            onChange={(e) => update('backend_http_settings.port', parseInt(e.target.value, 10) || 0)}
            error={errors['settings.port']}
            min={1}
            max={65535}
          />
        </div>
        <Input
          label="Host Name (optional)"
          value={s.host_name ?? ''}
          onChange={(e) => update('backend_http_settings.host_name', e.target.value || undefined)}
          placeholder="e.g. apim.dev.orangepeak.net"
        />
        <Input
          label="Path (optional)"
          value={s.path ?? ''}
          onChange={(e) => update('backend_http_settings.path', e.target.value || undefined)}
          placeholder="e.g. /api"
        />
        <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
          <input
            type="checkbox"
            className="rounded"
            checked={s.pick_host_name_from_backend_address ?? false}
            onChange={(e) => update('backend_http_settings.pick_host_name_from_backend_address', e.target.checked || undefined)}
          />
          Pick host name from backend address
        </label>
      </div>
    );
  }

  function renderListeners() {
    return (
      <div className="space-y-4">
        {errors['listeners'] && <p className="text-xs text-red-400">{errors['listeners']}</p>}
        {entry.listeners.map((l, i) => (
          <div key={i} className="bg-gray-800/50 border border-gray-700 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-300">Listener {i + 1}</span>
              <button
                type="button"
                onClick={() => removeListener(i)}
                className="text-gray-500 hover:text-red-400 transition-colors"
              >
                <Trash2 size={13} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Name"
                value={l.name}
                onChange={(e) => updateListener(i, { name: e.target.value })}
                error={errors[`listener.${i}.name`]}
                placeholder="e.g. listener-cyberfront-front"
              />
              <Select
                label="Protocol"
                value={l.protocol}
                onChange={(e) => updateListener(i, { protocol: e.target.value as 'Http' | 'Https' })}
                options={[{ value: 'Https', label: 'HTTPS' }, { value: 'Http', label: 'HTTP' }]}
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-300 mb-1.5 block">Host Names</label>
              <ArrayRows
                values={l.host_names}
                onChange={(v) => updateListener(i, { host_names: v })}
                placeholder="e.g. app.dev.orangepeak.net"
                error={errors[`listener.${i}.host_names`]}
              />
            </div>
            <Select
              label="Frontend Type (optional)"
              value={l.frontend_type ?? ''}
              onChange={(e) => updateListener(i, { frontend_type: (e.target.value || undefined) as 'private' | 'public' | undefined })}
              options={[
                { value: '', label: '— default —' },
                { value: 'private', label: 'Private' },
                { value: 'public', label: 'Public' },
              ]}
            />

            {/* WAF Override */}
            <div className="border-t border-gray-700 pt-3">
              <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer mb-3">
                <input
                  type="checkbox"
                  className="rounded"
                  checked={!!l.waf}
                  onChange={(e) => toggleListenerWaf(i, e.target.checked)}
                />
                WAF override (per-listener policy)
              </label>

              {l.waf && (
                <div className="space-y-3 pl-2">
                  <div className="grid grid-cols-2 gap-3">
                    <Select
                      label="Mode"
                      value={l.waf.mode ?? 'Prevention'}
                      onChange={(e) => updateListenerWaf(i, { mode: e.target.value })}
                      options={[
                        { value: 'Prevention', label: 'Prevention' },
                        { value: 'Detection', label: 'Detection' },
                      ]}
                    />
                    <Select
                      label="OWASP Version"
                      value={l.waf.owasp_version ?? '3.2'}
                      onChange={(e) => updateListenerWaf(i, { owasp_version: e.target.value })}
                      options={[
                        { value: '3.2', label: '3.2' },
                        { value: '3.1', label: '3.1' },
                        { value: '3.0', label: '3.0' },
                      ]}
                    />
                  </div>

                  {/* Disabled Rules */}
                  <div>
                    <p className="text-sm font-medium text-gray-300 mb-1.5">Disabled Rules</p>
                    <div className="space-y-1.5">
                      {Object.entries(l.waf.disabled_rules ?? {}).map(([group, ids]) => (
                        <div key={group} className="flex gap-2 items-center">
                          <input
                            value={group}
                            onChange={(e) => updateDisabledRule(i, group, e.target.value, ids)}
                            placeholder="Rule group (e.g. REQUEST-920)"
                            className="flex-1 bg-gray-800 border border-gray-600 rounded-lg px-3 py-1.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
                          />
                          <input
                            value={ids.join(', ')}
                            onChange={(e) => updateDisabledRule(i, group, group, e.target.value.split(',').map((s) => parseInt(s.trim(), 10)).filter((n) => !isNaN(n)))}
                            placeholder="Rule IDs (e.g. 920350, 920420)"
                            className="flex-1 bg-gray-800 border border-gray-600 rounded-lg px-3 py-1.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
                          />
                          <button type="button" onClick={() => removeDisabledRule(i, group)} className="p-1.5 text-gray-500 hover:text-red-400 transition-colors">
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => addDisabledRule(i)}
                      className="flex items-center gap-1 text-xs text-brand-400 hover:text-brand-300 transition-colors mt-1.5"
                    >
                      <Plus size={11} /> Add Rule Group
                    </button>
                  </div>

                  {/* Exclusions */}
                  <div>
                    <p className="text-sm font-medium text-gray-300 mb-1.5">Exclusions</p>
                    <div className="space-y-2">
                      {(l.waf.exclusions ?? []).map((ex, ei) => (
                        <div key={ei} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2 items-end">
                          <Select
                            label={ei === 0 ? 'Match Variable' : undefined}
                            value={ex.match_variable}
                            onChange={(e) => updateExclusion(i, ei, { match_variable: e.target.value })}
                            options={[
                              { value: 'RequestHeaderNames', label: 'RequestHeaderNames' },
                              { value: 'RequestCookieNames', label: 'RequestCookieNames' },
                              { value: 'RequestArgNames', label: 'RequestArgNames' },
                              { value: 'RequestHeaderValues', label: 'RequestHeaderValues' },
                              { value: 'RequestCookieValues', label: 'RequestCookieValues' },
                              { value: 'RequestArgValues', label: 'RequestArgValues' },
                            ]}
                          />
                          <div>
                            {ei === 0 && <label className="text-sm font-medium text-gray-300 mb-1.5 block">Selector</label>}
                            <input
                              value={ex.selector}
                              onChange={(e) => updateExclusion(i, ei, { selector: e.target.value })}
                              placeholder="e.g. x-custom-header"
                              className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-1.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
                            />
                          </div>
                          <Select
                            label={ei === 0 ? 'Operator' : undefined}
                            value={ex.selector_match_operator}
                            onChange={(e) => updateExclusion(i, ei, { selector_match_operator: e.target.value })}
                            options={[
                              { value: 'Equals', label: 'Equals' },
                              { value: 'StartsWith', label: 'StartsWith' },
                              { value: 'EndsWith', label: 'EndsWith' },
                              { value: 'Contains', label: 'Contains' },
                              { value: 'EqualsAny', label: 'EqualsAny' },
                            ]}
                          />
                          <button type="button" onClick={() => removeExclusion(i, ei)} className="p-1.5 text-gray-500 hover:text-red-400 transition-colors mb-0.5">
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => addExclusion(i)}
                      className="flex items-center gap-1 text-xs text-brand-400 hover:text-brand-300 transition-colors mt-1.5"
                    >
                      <Plus size={11} /> Add Exclusion
                    </button>
                  </div>

                  {/* Custom Rules */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <p className="text-sm font-medium text-gray-300">Custom Rules</p>
                      <button
                        type="button"
                        onClick={() => setCustomRuleModal({ listenerIdx: i })}
                        className="flex items-center gap-1 text-xs text-brand-400 hover:text-brand-300 transition-colors"
                      >
                        <Plus size={11} /> Add Rule
                      </button>
                    </div>
                    {(l.waf.custom_rules ?? []).length === 0 && (
                      <p className="text-xs text-gray-600 italic">No custom rules.</p>
                    )}
                    {(l.waf.custom_rules ?? []).length > 0 && (
                      <div className="rounded-lg border border-gray-700/60 overflow-hidden">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="border-b border-gray-700/60 bg-gray-800/40">
                              <th className="text-left px-3 py-2 text-gray-400 font-medium">Name</th>
                              <th className="text-left px-3 py-2 text-gray-400 font-medium">Priority</th>
                              <th className="text-left px-3 py-2 text-gray-400 font-medium">Action</th>
                              <th className="px-3 py-2" />
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-700/40">
                            {(l.waf.custom_rules ?? []).map((rule, ri) => (
                              <tr key={ri} className="group hover:bg-gray-800/30">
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
                                <td className="px-3 py-2 text-right">
                                  <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100">
                                    <button
                                      type="button"
                                      onClick={() => setCustomRuleModal({ listenerIdx: i, ruleIdx: ri })}
                                      className="p-1 text-gray-500 hover:text-brand-400 rounded"
                                      title="Edit rule"
                                    >
                                      <Pencil size={12} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => removeListenerCustomRule(i, ri)}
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
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
        <Button type="button" variant="ghost" size="sm" icon={<Plus size={13} />} onClick={addListener}>
          Add Listener
        </Button>
      </div>
    );
  }

  function renderRules() {
    return (
      <div className="space-y-4">
        {errors['rules'] && <p className="text-xs text-red-400">{errors['rules']}</p>}
        {entry.request_routing_rules.map((r, i) => (
          <div key={i} className="bg-gray-800/50 border border-gray-700 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-300">Rule {i + 1}</span>
              <button type="button" onClick={() => removeRule(i)} className="text-gray-500 hover:text-red-400 transition-colors">
                <Trash2 size={13} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Rule Name"
                value={r.name}
                onChange={(e) => updateRule(i, { name: e.target.value })}
                error={errors[`rule.${i}.name`]}
                placeholder="e.g. rule-cyberfront-front"
              />
              <Input
                label="Priority"
                type="number"
                value={String(r.priority)}
                onChange={(e) => updateRule(i, { priority: parseInt(e.target.value, 10) || 1 })}
                error={errors[`rule.${i}.priority`]}
                min={1}
              />
            </div>
            <Select
              label="Listener"
              value={r.http_listener_name}
              onChange={(e) => updateRule(i, { http_listener_name: e.target.value })}
              options={[
                { value: '', label: '— select listener —' },
                ...listenerNameOptions,
              ]}
              error={errors[`rule.${i}.listener`]}
            />
          </div>
        ))}
        <Button type="button" variant="ghost" size="sm" icon={<Plus size={13} />} onClick={addRule}>
          Add Rule
        </Button>
      </div>
    );
  }

  function renderProbe() {
    return (
      <div className="space-y-4">
        <label className="flex items-center gap-2 text-sm font-medium text-gray-300 cursor-pointer">
          <input
            type="checkbox"
            className="rounded"
            checked={hasProbe}
            onChange={(e) => {
              setHasProbe(e.target.checked);
              if (e.target.checked && !entry.probe) setEntry((p) => ({ ...p, probe: defaultProbe() }));
              else if (!e.target.checked) setEntry((p) => ({ ...p, probe: undefined }));
            }}
          />
          Enable health probe
        </label>

        {hasProbe && entry.probe && (
          <div className="space-y-4">
            <Input
              label="Probe Name"
              value={entry.probe.name}
              onChange={(e) => updateProbe({ name: e.target.value })}
              error={errors['probe.name']}
              placeholder="e.g. probe-cyberfront-backend"
            />
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Protocol"
                value={entry.probe.protocol}
                onChange={(e) => updateProbe({ protocol: e.target.value as 'Http' | 'Https' })}
                options={[{ value: 'Https', label: 'HTTPS' }, { value: 'Http', label: 'HTTP' }]}
              />
              <Input
                label="Path"
                value={entry.probe.path}
                onChange={(e) => updateProbe({ path: e.target.value })}
                error={errors['probe.path']}
                placeholder="/"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Input
                label="Interval (s)"
                type="number"
                value={String(entry.probe.interval)}
                onChange={(e) => updateProbe({ interval: parseInt(e.target.value, 10) || 30 })}
                error={errors['probe.interval']}
                min={1}
                max={3600}
              />
              <Input
                label="Timeout (s)"
                type="number"
                value={String(entry.probe.timeout)}
                onChange={(e) => updateProbe({ timeout: parseInt(e.target.value, 10) || 20 })}
                error={errors['probe.timeout']}
                min={1}
              />
              <Input
                label="Unhealthy Threshold"
                type="number"
                value={String(entry.probe.unhealthy_threshold)}
                onChange={(e) => updateProbe({ unhealthy_threshold: parseInt(e.target.value, 10) || 3 })}
                error={errors['probe.threshold']}
                min={1}
                max={20}
              />
            </div>
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
                <input
                  type="checkbox"
                  className="rounded"
                  checked={entry.probe.pick_host_name_from_backend_http_settings ?? false}
                  onChange={(e) => updateProbe({ pick_host_name_from_backend_http_settings: e.target.checked || undefined })}
                />
                Pick host name from backend HTTP settings
              </label>
              <Input
                label="Host (optional)"
                value={entry.probe.host ?? ''}
                onChange={(e) => updateProbe({ host: e.target.value || undefined })}
                placeholder="e.g. app.example.com"
              />
              {errors['probe.host'] && <p className="text-xs text-red-400">{errors['probe.host']}</p>}
            </div>
            <div>
              <label className="text-sm font-medium text-gray-300 mb-1.5 block">Match Status Codes</label>
              <ArrayRows
                values={entry.probe.match?.status_code ?? []}
                onChange={(v) => updateProbe({ match: { status_code: v } })}
                placeholder="e.g. 200-400"
              />
              <p className="text-xs text-gray-500 mt-1">Format: "200" or "200-404"</p>
            </div>
          </div>
        )}
      </div>
    );
  }

  function renderRewrite() {
    const rws = entry.rewrite_rule_set;
    return (
      <div className="space-y-4">
        <label className="flex items-center gap-2 text-sm font-medium text-gray-300 cursor-pointer">
          <input
            type="checkbox"
            className="rounded"
            checked={hasRewrite}
            onChange={(e) => {
              setHasRewrite(e.target.checked);
              if (e.target.checked && !entry.rewrite_rule_set) setEntry((p) => ({ ...p, rewrite_rule_set: defaultRewriteRuleSet() }));
              else if (!e.target.checked) setEntry((p) => ({ ...p, rewrite_rule_set: undefined }));
            }}
          />
          Enable rewrite rule set
        </label>

        {hasRewrite && rws && (
          <div className="space-y-4">
            <Input
              label="Rule Set Name"
              value={rws.name}
              onChange={(e) => setEntry((p) => ({ ...p, rewrite_rule_set: { ...rws, name: e.target.value } }))}
              error={errors['rewrite.name']}
              placeholder="e.g. zira-storage-account-rewrite"
            />
            {rws.rewrite_rules.map((rule, ri) => (
              <div key={ri} className="bg-gray-800/50 border border-gray-700 rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-300">Rewrite Rule {ri + 1}</span>
                  <button type="button" onClick={() => removeRewriteRule(ri)} className="text-gray-500 hover:text-red-400 transition-colors">
                    <Trash2 size={13} />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Name"
                    value={rule.name}
                    onChange={(e) => updateRewriteRule(ri, { name: e.target.value })}
                    error={errors[`rewrite.rule.${ri}.name`]}
                    placeholder="e.g. DisableCache"
                  />
                  <Input
                    label="Sequence"
                    type="number"
                    value={String(rule.rule_sequence)}
                    onChange={(e) => updateRewriteRule(ri, { rule_sequence: parseInt(e.target.value, 10) || 1 })}
                    error={errors[`rewrite.rule.${ri}.seq`]}
                    min={1}
                  />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-300 mb-1.5">Response Headers</p>
                  {rule.response_header_config.map((hc, hi) => (
                    <div key={hi} className="flex gap-2 mb-1.5">
                      <input
                        value={hc.header_name}
                        onChange={(e) => updateHeader(ri, hi, { header_name: e.target.value })}
                        placeholder="Header-Name"
                        className="flex-1 bg-gray-800 border border-gray-600 rounded-lg px-3 py-1.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
                      />
                      <input
                        value={hc.header_value}
                        onChange={(e) => updateHeader(ri, hi, { header_value: e.target.value })}
                        placeholder="Header-Value"
                        className="flex-1 bg-gray-800 border border-gray-600 rounded-lg px-3 py-1.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
                      />
                      <button type="button" onClick={() => removeHeader(ri, hi)} className="text-gray-500 hover:text-red-400 transition-colors p-1.5">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => addHeader(ri)}
                    className="flex items-center gap-1 text-xs text-brand-400 hover:text-brand-300 transition-colors mt-1"
                  >
                    <Plus size={11} /> Add Header
                  </button>
                </div>
              </div>
            ))}
            <Button type="button" variant="ghost" size="sm" icon={<Plus size={13} />} onClick={addRewriteRule}>
              Add Rewrite Rule
            </Button>
          </div>
        )}
      </div>
    );
  }

  const tabHasError: Record<TabKey, boolean> = {
    pool: !!(errors['key'] || errors['pool.name'] || errors['pool.targets']),
    settings: !!(errors['settings.name'] || errors['settings.port']),
    listeners: Object.keys(errors).some((k) => k.startsWith('listener') || k === 'listeners'),
    rules: Object.keys(errors).some((k) => k.startsWith('rule') || k === 'rules'),
    probe: Object.keys(errors).some((k) => k.startsWith('probe')),
    rewrite: Object.keys(errors).some((k) => k.startsWith('rewrite')),
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'create' ? 'New Application Gateway Entry' : `Edit: ${initialEntry?.key ?? ''}`}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={saving} onClick={handleSave}>Save</Button>
        </>
      }
    >
      {/* Entry key (only editable in create mode) */}
      {mode === 'create' && (
        <div className="mb-4 pb-4 border-b border-gray-700">
          <Input
            label="Entry Key"
            value={entry.key}
            onChange={(e) => setEntry((p) => ({ ...p, key: e.target.value }))}
            error={errors['key']}
            placeholder="e.g. cyberfront-front"
            hint="Unique identifier for this entry in appgw_configuration"
          />
        </div>
      )}

      {/* Tab bar */}
      <div className="border-b border-gray-700 mb-4">
        <nav className="-mb-px flex gap-0">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            const hasErr = tabHasError[tab.key];
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={[
                  'relative px-4 py-2.5 text-sm font-medium transition-colors select-none focus:outline-none',
                  isActive ? 'text-brand-400' : 'text-gray-500 hover:text-gray-300',
                ].join(' ')}
              >
                {tab.label}
                {hasErr && (
                  <span className="ml-1 inline-block w-1.5 h-1.5 rounded-full bg-red-400 align-middle" />
                )}
                {isActive && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand-400 rounded-t" />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Tab content */}
      <div className="min-h-[300px]">
        {activeTab === 'pool'      && renderPool()}
        {activeTab === 'settings'  && renderSettings()}
        {activeTab === 'listeners' && renderListeners()}
        {activeTab === 'rules'     && renderRules()}
        {activeTab === 'probe'     && renderProbe()}
        {activeTab === 'rewrite'   && renderRewrite()}
      </div>

      {customRuleModal && (
        <WafCustomRuleModal
          open={!!customRuleModal}
          onClose={() => setCustomRuleModal(null)}
          onSave={(rule) => {
            if (customRuleModal.ruleIdx !== undefined) {
              updateListenerCustomRule(customRuleModal.listenerIdx, customRuleModal.ruleIdx, rule);
            } else {
              addListenerCustomRule(customRuleModal.listenerIdx, rule);
            }
            setCustomRuleModal(null);
          }}
          existing={
            customRuleModal.ruleIdx !== undefined
              ? entry.listeners[customRuleModal.listenerIdx]?.waf?.custom_rules?.[customRuleModal.ruleIdx]
              : undefined
          }
        />
      )}
    </Modal>
  );
}
