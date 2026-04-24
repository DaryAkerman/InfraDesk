import { Input } from '../ui/Input';
import { ArrayInput } from '../ui/ArrayInput';
import { ProtocolMultiSelect } from '../ui/ProtocolMultiSelect';
import type { DnatRule } from '../../types/firewall';
import { isValidSlug, isValidCidr, isValidIpv4, slugError, DNAT_PROTOCOLS } from '../../utils/validation';

interface Props {
  value: Partial<DnatRule>;
  onChange: (v: Partial<DnatRule>) => void;
}

function isValidSinglePort(s: string): boolean {
  if (!s) return true; // optional field
  const n = Number(s);
  return Number.isInteger(n) && n >= 1 && n <= 65535 && String(n) === s;
}

export function DnatRuleForm({ value, onChange }: Props) {
  const upd = (key: keyof DnatRule, val: unknown) =>
    onChange({ ...value, [key]: val } as Partial<DnatRule>);

  const dstPortError = value.destination_port && !isValidSinglePort(value.destination_port)
    ? 'Must be a number between 1 and 65535'
    : undefined;

  const transPortError = value.translated_port && !isValidSinglePort(value.translated_port)
    ? 'Must be a number between 1 and 65535'
    : undefined;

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
        options={DNAT_PROTOCOLS}
        value={(value.protocols ?? []) as string[]}
        onChange={(v) => upd('protocols', v as DnatRule['protocols'])}
        error={protocolError}
        hint="TCP or UDP"
      />

      <ArrayInput
        label="Source Addresses"
        value={value.source_addresses ?? []}
        onChange={(v) => upd('source_addresses', v)}
        validate={isValidCidr}
        hint="CIDR (e.g. 10.0.0.0/24) or *"
      />

      <div className="grid grid-cols-2 gap-4">
        <Input
          label="Destination Address"
          value={value.destination_address ?? ''}
          onChange={(e) => upd('destination_address', e.target.value)}
          error={value.destination_address && !isValidIpv4(value.destination_address) ? 'Must be a valid IPv4 address' : undefined}
          hint="Public IP to intercept"
        />
        <Input
          label="Destination Port"
          type="number"
          value={value.destination_port ?? ''}
          onChange={(e) => upd('destination_port', e.target.value)}
          error={dstPortError}
          hint="1–65535"
        />
        <Input
          label="Translated Address"
          value={value.translated_address ?? ''}
          onChange={(e) => upd('translated_address', e.target.value)}
          error={value.translated_address && !isValidIpv4(value.translated_address) ? 'Must be a valid IPv4 address' : undefined}
        />
        <Input
          label="Translated FQDN"
          value={value.translated_fqdn ?? ''}
          onChange={(e) => upd('translated_fqdn', e.target.value)}
        />
        <Input
          label="Translated Port"
          type="number"
          value={value.translated_port ?? ''}
          onChange={(e) => upd('translated_port', e.target.value)}
          error={transPortError}
          hint="1–65535"
        />
      </div>
    </div>
  );
}
