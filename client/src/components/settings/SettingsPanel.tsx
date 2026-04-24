import { useState, useCallback } from 'react';
import { Save, RefreshCw } from 'lucide-react';
import { Button } from '../ui/Button';
import { ArrayInput } from '../ui/ArrayInput';
import { Input } from '../ui/Input';
import type { GeneralSetting, GeneralSettingsState, SettingValue } from '../../types/settings';
import type { EnvironmentKey } from '../../types/firewall';
import * as api from '../../api/settingsApi';
import { useSettingsStore } from '../../store/settingsStore';
import { isValidFqdn } from '../../utils/validation';
import toast from 'react-hot-toast';

interface Props {
  envKey: EnvironmentKey;
  state: GeneralSettingsState;
  onRefresh: () => void;
  loading: boolean;
}

// Human-readable labels for known keys
const KNOWN_LABELS: Record<string, string> = {
  private_dns_zones: 'Private DNS Zones',
  location: 'Location',
  environment: 'Environment',
  resource_group_name: 'Resource Group Name',
  vnet_name: 'VNet Name',
  sku_name: 'SKU Name',
  node_env: 'Node Environment',
};

// Hints for known keys
const KNOWN_HINTS: Record<string, string> = {
  private_dns_zones: 'e.g. privatelink.blob.core.windows.net',
  location: 'Azure region name',
  environment: 'Environment identifier',
};

function getLabel(key: string): string {
  return KNOWN_LABELS[key] ?? key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function getHint(key: string): string | undefined {
  return KNOWN_HINTS[key];
}

// Per-key validation for string_list entries
function getListValidator(key: string): ((v: string) => boolean) | undefined {
  if (key === 'private_dns_zones') return isValidFqdn;
  return undefined;
}

// ─── Setting row editors ──────────────────────────────────────────────────────

interface RowProps {
  setting: GeneralSetting;
  onChange: (key: string, value: SettingValue) => void;
  errors: Record<string, string>;
}

function SettingRow({ setting, onChange, errors }: RowProps) {
  const { key, value, type } = setting;
  const label = getLabel(key);
  const hint = getHint(key);
  const err = errors[key];

  if (type === 'string_list') {
    return (
      <div className="space-y-1">
        <ArrayInput
          label={label}
          value={value as string[]}
          onChange={(v) => onChange(key, v)}
          validate={getListValidator(key)}
          hint={hint}
        />
        {err && <p className="text-xs text-red-400">{err}</p>}
      </div>
    );
  }

  if (type === 'string_map') {
    const map = value as Record<string, string>;
    return (
      <div className="space-y-1">
        <label className="block text-sm font-medium text-gray-300">{label}</label>
        <div className="rounded-lg border border-gray-700 bg-gray-800/40 divide-y divide-gray-700/50">
          {Object.entries(map).length === 0 && (
            <p className="px-3 py-2 text-xs text-gray-600 italic">Empty</p>
          )}
          {Object.entries(map).map(([k, v]) => (
            <div key={k} className="flex items-center gap-2 px-3 py-1.5 text-xs">
              <span className="text-gray-400 w-40 shrink-0 font-mono">{k}</span>
              <span className="text-gray-500">=</span>
              <Input
                value={v}
                onChange={(e) => onChange(key, { ...map, [k]: e.target.value })}
              />
            </div>
          ))}
        </div>
        {err && <p className="text-xs text-red-400">{err}</p>}
      </div>
    );
  }

  if (type === 'boolean') {
    return (
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-gray-300">{label}</label>
        <button
          onClick={() => onChange(key, !(value as boolean))}
          className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
            value ? 'bg-brand-500' : 'bg-gray-600'
          }`}
        >
          <span
            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
              value ? 'translate-x-4.5' : 'translate-x-0.5'
            }`}
          />
        </button>
      </div>
    );
  }

  // string or number
  return (
    <Input
      label={label}
      value={String(value)}
      type={type === 'number' ? 'number' : 'text'}
      onChange={(e) => onChange(key, type === 'number' ? Number(e.target.value) : e.target.value)}
      hint={hint}
      error={err}
    />
  );
}

// ─── Main panel ───────────────────────────────────────────────────────────────

export function SettingsPanel({ envKey, state, onRefresh, loading }: Props) {
  const { setSettingsState } = useSettingsStore();
  const [settings, setSettings] = useState<GeneralSetting[]>(state.settings);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);

  // Reset local state when prop state changes (e.g. after refresh)
  useState(() => {
    setSettings(state.settings);
    setDirty(false);
    setErrors({});
  });

  const handleChange = useCallback((key: string, value: SettingValue) => {
    setSettings((prev) => prev.map((s) => (s.key === key ? { ...s, value } : s)));
    setDirty(true);
    setErrors((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  async function handleSave() {
    setSaving(true);
    setErrors({});
    try {
      const updated = await api.saveSettings(envKey, settings);
      setSettingsState(updated);
      setSettings(updated.settings);
      setDirty(false);
      toast.success('Settings saved');
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { errors?: Array<{ field: string; message: string }> } } };
      const serverErrors = apiErr?.response?.data?.errors;
      if (serverErrors) {
        const map: Record<string, string> = {};
        for (const e of serverErrors) map[e.field] = e.message;
        setErrors(map);
      } else {
        toast.error('Failed to save settings');
      }
    } finally {
      setSaving(false);
    }
  }

  if (settings.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <p className="text-gray-500 text-sm">No general settings found in this environment&apos;s tfvars file.</p>
      </div>
    );
  }

  // Group: known list fields first, then strings, then others
  const listSettings = settings.filter((s) => s.type === 'string_list');
  const otherSettings = settings.filter((s) => s.type !== 'string_list');

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-2xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-white">General Settings</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Non-firewall, non-AppGW variables from the tfvars file
            </p>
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

        {/* List settings (e.g. private_dns_zones) */}
        {listSettings.length > 0 && (
          <section className="bg-gray-900 border border-gray-700/60 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wide">Lists</h3>
            {listSettings.map((s) => (
              <SettingRow key={s.key} setting={s} onChange={handleChange} errors={errors} />
            ))}
          </section>
        )}

        {/* Scalar/map settings */}
        {otherSettings.length > 0 && (
          <section className="bg-gray-900 border border-gray-700/60 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wide">Variables</h3>
            {otherSettings.map((s) => (
              <SettingRow key={s.key} setting={s} onChange={handleChange} errors={errors} />
            ))}
          </section>
        )}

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
