import { ArrayInput } from '../ui/ArrayInput';
import { Input } from '../ui/Input';
import { ProtocolMultiSelect } from '../ui/ProtocolMultiSelect';
import type { NetworkRule } from '../../types/firewall';
import { isValidSlug, isValidCidr, isValidCidrOrServiceTag, isValidFqdn, isValidIpGroup, isValidPort, slugError, NETWORK_PROTOCOLS } from '../../utils/validation';

interface Props {
  value: Partial<NetworkRule>;
  onChange: (v: Partial<NetworkRule>) => void;
  ipGroups: Record<string, string[]>;
}

export function NetworkRuleForm({ value, onChange, ipGroups }: Props) {
  const upd = (key: keyof NetworkRule, val: unknown) =>
    onChange({ ...value, [key]: val } as Partial<NetworkRule>);

  const ipGroupNames = Object.keys(ipGroups);

  const hasSrcAddr  = (value.source_addresses ?? []).length > 0;
  const hasSrcGroup = (value.source_ip_groups  ?? []).length > 0;
  const hasDstAddr  = (value.destination_addresses ?? []).length > 0;
  const hasDstGroup = (value.destination_ip_groups  ?? []).length > 0;
  const hasDstFqdn  = (value.destination_fqdns     ?? []).length > 0;

  const srcAddrDisabled  = hasSrcGroup;
  const srcGroupDisabled = hasSrcAddr;
  const dstAddrDisabled  = hasDstGroup || hasDstFqdn;
  const dstGroupDisabled = hasDstAddr  || hasDstFqdn;
  const dstFqdnDisabled  = hasDstAddr  || hasDstGroup;

  function dstAddrReason() {
    if (hasDstGroup && hasDstFqdn) return 'Remove Destination IP Groups and FQDNs first';
    if (hasDstGroup) return 'Remove all Destination IP Groups first to use addresses instead';
    return 'Remove all Destination FQDNs first to use addresses instead';
  }
  function dstGroupReason() {
    if (hasDstAddr && hasDstFqdn) return 'Remove Destination Addresses and FQDNs first';
    if (hasDstAddr) return 'Remove all Destination Addresses first to use IP groups instead';
    return 'Remove all Destination FQDNs first to use IP groups instead';
  }
  function dstFqdnReason() {
    if (hasDstAddr && hasDstGroup) return 'Remove Destination Addresses and IP Groups first';
    if (hasDstAddr) return 'Remove all Destination Addresses first to use FQDNs instead';
    return 'Remove all Destination IP Groups first to use FQDNs instead';
  }

  const protocolError = (value.protocols ?? []).length === 0 ? 'At least one protocol is required' : undefined;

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

      <ProtocolMultiSelect
        label="Protocols"
        options={NETWORK_PROTOCOLS}
        value={(value.protocols ?? []) as string[]}
        onChange={(v) => upd('protocols', v)}
        error={protocolError}
        hint="Select one or more"
      />

      <ArrayInput
        label="Source Addresses"
        value={value.source_addresses ?? []}
        onChange={(v) => upd('source_addresses', v)}
        validate={isValidCidr}
        hint="CIDR (e.g. 10.0.0.0/24) or *"
        disabled={srcAddrDisabled}
        disabledReason={srcAddrDisabled ? 'Remove all Source IP Groups first to use addresses instead' : undefined}
      />
      <ArrayInput
        label="Source IP Groups"
        value={value.source_ip_groups ?? []}
        onChange={(v) => upd('source_ip_groups', v)}
        options={ipGroupNames}
        validate={(v) => isValidIpGroup(v, ipGroups)}
        hint="Choose from defined IP groups"
        disabled={srcGroupDisabled}
        disabledReason={srcGroupDisabled ? 'Remove all Source Addresses first to use IP groups instead' : undefined}
      />

      <ArrayInput
        label="Destination Addresses"
        value={value.destination_addresses ?? []}
        onChange={(v) => upd('destination_addresses', v)}
        validate={isValidCidrOrServiceTag}
        hint="CIDR (e.g. 10.0.0.0/24), * or service tag (e.g. AzureCloud, Storage.WestEurope)"
        disabled={dstAddrDisabled}
        disabledReason={dstAddrDisabled ? dstAddrReason() : undefined}
      />
      <ArrayInput
        label="Destination IP Groups"
        value={value.destination_ip_groups ?? []}
        onChange={(v) => upd('destination_ip_groups', v)}
        options={ipGroupNames}
        validate={(v) => isValidIpGroup(v, ipGroups)}
        hint="Choose from defined IP groups"
        disabled={dstGroupDisabled}
        disabledReason={dstGroupDisabled ? dstGroupReason() : undefined}
      />
      <ArrayInput
        label="Destination FQDNs"
        value={value.destination_fqdns ?? []}
        onChange={(v) => upd('destination_fqdns', v)}
        validate={isValidFqdn}
        hint="Full domain only — no wildcards (e.g. google.com)"
        disabled={dstFqdnDisabled}
        disabledReason={dstFqdnDisabled ? dstFqdnReason() : undefined}
      />
      <ArrayInput
        label="Destination Ports"
        value={value.destination_ports ?? []}
        onChange={(v) => upd('destination_ports', v)}
        validate={isValidPort}
        hint="Numbers only — e.g. 80, 443, 8080-8090, *"
      />
    </div>
  );
}
