import { useState } from 'react';
import { X, Plus } from 'lucide-react';
import { Input } from '../ui/Input';
import { ArrayInput } from '../ui/ArrayInput';
import type { ApplicationRule } from '../../types/firewall';
import { isValidSlug, isValidCidr, isValidFqdnOrWildcard, isValidIpGroup, slugError, APP_PROTOCOL_TYPES } from '../../utils/validation';
import { AZURE_FQDN_TAGS } from '../../utils/azureFqdnTags';

// Each protocol type has exactly one valid port per Azure Firewall rules
const DEFAULT_PORTS: Record<string, number> = {
  Http: 80,
  Https: 443,
  Mssql: 1433,
};

interface Props {
  value: Partial<ApplicationRule> & { protocolStrings?: string[] };
  onChange: (v: Partial<ApplicationRule> & { protocolStrings?: string[] }) => void;
  ipGroups: Record<string, string[]>;
}

export function ApplicationRuleForm({ value, onChange, ipGroups }: Props) {
  const upd = (key: string, val: unknown) => onChange({ ...value, [key]: val });
  const ipGroupNames = Object.keys(ipGroups);

  const [protoType, setProtoType] = useState<string>(APP_PROTOCOL_TYPES[0]);

  const protocolStrings = value.protocolStrings ?? [];

  function addProtocol() {
    const port = DEFAULT_PORTS[protoType];
    const entry = `${protoType}:${port}`;
    if (!protocolStrings.includes(entry)) {
      upd('protocolStrings', [...protocolStrings, entry]);
    }
  }

  function removeProtocol(entry: string) {
    upd('protocolStrings', protocolStrings.filter((p) => p !== entry));
  }

  // ── Source mutual exclusion ────────────────────────────────────────────────
  const hasSrcAddr  = (value.source_addresses ?? []).length > 0;
  const hasSrcGroup = (value.source_ip_groups  ?? []).length > 0;

  // ── Destination mutual exclusion ───────────────────────────────────────────
  const hasDstFqdn = (value.destination_fqdns    ?? []).length > 0;
  const hasDstUrl  = (value.destination_urls      ?? []).length > 0;
  const hasDstTag  = (value.destination_fqdn_tags ?? []).length > 0;

  const dstFqdnDisabled = hasDstUrl || hasDstTag;
  const dstUrlDisabled  = hasDstFqdn || hasDstTag;
  const dstTagDisabled  = hasDstFqdn || hasDstUrl;

  function dstFqdnReason() {
    if (hasDstUrl && hasDstTag) return 'Remove Destination URLs and FQDN Tags first';
    if (hasDstUrl) return 'Remove all Destination URLs first to use FQDNs instead';
    return 'Remove all FQDN Tags first to use FQDNs instead';
  }
  function dstUrlReason() {
    if (hasDstFqdn && hasDstTag) return 'Remove Destination FQDNs and FQDN Tags first';
    if (hasDstFqdn) return 'Remove all Destination FQDNs first to use URLs instead';
    return 'Remove all FQDN Tags first to use URLs instead';
  }
  function dstTagReason() {
    if (hasDstFqdn && hasDstUrl) return 'Remove Destination FQDNs and URLs first';
    if (hasDstFqdn) return 'Remove all Destination FQDNs first to use FQDN Tags instead';
    return 'Remove all Destination URLs first to use FQDN Tags instead';
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-4">
        <Input
          label="Rule Name"
          value={value.name ?? ''}
          onChange={(e) => upd('name', e.target.value)}
          error={value.name ? slugError(value.name) : undefined}
          hint={!value.name || isValidSlug(value.name) ? 'Letters, numbers, hyphens only' : undefined}
        />
        <Input
          label="Description"
          value={value.description ?? ''}
          onChange={(e) => upd('description', e.target.value)}
        />
      </div>

      {/* ── Protocols ─────────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium text-gray-300">Protocols</label>

        {/* Selected protocols as tags */}
        {protocolStrings.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-1">
            {protocolStrings.map((p) => (
              <span
                key={p}
                className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs border bg-brand-700/40 text-brand-300 border-brand-600/50"
              >
                {p}
                <button
                  type="button"
                  onClick={() => removeProtocol(p)}
                  className="text-brand-400 hover:text-white"
                >
                  <X size={10} />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Add protocol — port is fixed per protocol type */}
        <div className="flex items-center gap-2">
          <select
            value={protoType}
            onChange={(e) => setProtoType(e.target.value)}
            className="bg-gray-800 border border-gray-600 text-white text-sm rounded-lg px-3 py-2 focus:ring-2 focus:ring-brand-500 focus:border-transparent"
          >
            {APP_PROTOCOL_TYPES.map((t) => (
              <option key={t} value={t}>{t} (port {DEFAULT_PORTS[t]})</option>
            ))}
          </select>
          <button
            type="button"
            onClick={addProtocol}
            className="flex items-center gap-1 px-3 py-2 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-sm font-medium"
          >
            <Plus size={13} /> Add
          </button>
        </div>
        {protocolStrings.length === 0 && (
          <p className="text-xs text-red-400">At least one protocol is required</p>
        )}
      </div>

      <ArrayInput
        label="Source Addresses"
        value={value.source_addresses ?? []}
        onChange={(v) => upd('source_addresses', v)}
        validate={isValidCidr}
        hint="CIDR (e.g. 10.0.0.0/24) or *"
        disabled={hasSrcGroup}
        disabledReason={hasSrcGroup ? 'Remove all Source IP Groups first to use addresses instead' : undefined}
      />
      <ArrayInput
        label="Source IP Groups"
        value={value.source_ip_groups ?? []}
        onChange={(v) => upd('source_ip_groups', v)}
        options={ipGroupNames}
        validate={(v) => isValidIpGroup(v, ipGroups)}
        hint="Choose from defined IP groups"
        disabled={hasSrcAddr}
        disabledReason={hasSrcAddr ? 'Remove all Source Addresses first to use IP groups instead' : undefined}
      />

      <ArrayInput
        label="Destination FQDNs"
        value={value.destination_fqdns ?? []}
        onChange={(v) => upd('destination_fqdns', v)}
        validate={isValidFqdnOrWildcard}
        hint="e.g. google.com or *.google.com"
        disabled={dstFqdnDisabled}
        disabledReason={dstFqdnDisabled ? dstFqdnReason() : undefined}
      />
      <ArrayInput
        label="Destination URLs"
        value={value.destination_urls ?? []}
        onChange={(v) => upd('destination_urls', v)}
        disabled={dstUrlDisabled}
        disabledReason={dstUrlDisabled ? dstUrlReason() : undefined}
      />
      <ArrayInput
        label="FQDN Tags"
        value={value.destination_fqdn_tags ?? []}
        onChange={(v) => upd('destination_fqdn_tags', v)}
        options={AZURE_FQDN_TAGS}
        placeholder="Type or select a tag…"
        hint="Azure service tags, e.g. WindowsUpdate, Office365.Exchange"
        disabled={dstTagDisabled}
        disabledReason={dstTagDisabled ? dstTagReason() : undefined}
      />
    </div>
  );
}
