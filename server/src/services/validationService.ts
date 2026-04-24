import type { RuleCollectionGroup, RuleCollection, RuleCollectionType } from '../types/firewall.js';

// ─── Primitive helpers ────────────────────────────────────────────────────────

const SLUG_RE = /^[a-zA-Z0-9][a-zA-Z0-9\-]*$/;
const CIDR_RE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/;
const IPV4_RE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const FQDN_RE = /^[a-zA-Z0-9][a-zA-Z0-9\-\.]*\.[a-zA-Z]{2,}$/;
const FQDN_WILD_RE = /^(\*\.)?[a-zA-Z0-9][a-zA-Z0-9\-\.]*\.[a-zA-Z]{2,}$/;

const SERVICE_TAG_RE = /^[A-Za-z][A-Za-z0-9]*(\.[A-Za-z][A-Za-z0-9]*)*$/;

const NETWORK_PROTOCOLS = new Set(['TCP', 'UDP', 'ICMP', 'Any']);
const DNAT_PROTOCOLS    = new Set(['TCP', 'UDP']);
const APP_PROTOCOL_TYPES = new Set(['Http', 'Https', 'Mssql']);

function isSlug(s: string): boolean {
  return SLUG_RE.test(s);
}

function isCidr(s: string): boolean {
  if (s === '*') return true;
  const m = s.match(CIDR_RE);
  if (!m) return false;
  const octs = [+m[1], +m[2], +m[3], +m[4]];
  return octs.every((o) => o >= 0 && o <= 255) && +m[5] <= 32;
}

function isCidrOrServiceTag(s: string): boolean {
  return isCidr(s) || SERVICE_TAG_RE.test(s);
}

function isIpv4(s: string): boolean {
  if (!s) return true;
  const m = s.match(IPV4_RE);
  if (!m) return false;
  return [+m[1], +m[2], +m[3], +m[4]].every((o) => o >= 0 && o <= 255);
}

function isFqdn(s: string): boolean {
  return FQDN_RE.test(s);
}

function isFqdnOrWildcard(s: string): boolean {
  return FQDN_WILD_RE.test(s);
}

export function validateSlug(value: string, field: string): ValidationError | null {
  if (!value) return null; // presence checked separately
  if (!isSlug(value)) {
    return { field, message: 'Only letters, numbers, and hyphens — no spaces' };
  }
  return null;
}

export function findRcgNameConflict(
  rcgs: RuleCollectionGroup[],
  name: string,
  excludeId?: string
): string | null {
  const conflict = rcgs.find(
    (r) => r.rule_collection_group_name === name && r.id !== excludeId
  );
  return conflict ? conflict.rule_collection_group_name : null;
}

export function findRcNameConflict(
  rcg: RuleCollectionGroup,
  name: string,
  excludeId?: string
): string | null {
  const conflict = rcg.rule_collections.find(
    (c) => c.name === name && c.id !== excludeId
  );
  return conflict ? conflict.name : null;
}

export function findRcPriorityConflict(
  rcg: RuleCollectionGroup,
  priority: number,
  excludeId?: string
): string | null {
  const conflict = rcg.rule_collections.find(
    (c) => c.rule_priority === priority && c.id !== excludeId
  );
  return conflict ? conflict.name : null;
}

export function findRuleNameConflict(
  rc: RuleCollection,
  name: string,
  excludeName?: string
): string | null {
  const conflict = rc.rules.find(
    (r) => r.name === name && r.name !== excludeName
  );
  return conflict ? conflict.name : null;
}

function validateCidrList(addresses: string[], field: string): ValidationError[] {
  const errors: ValidationError[] = [];
  for (const addr of addresses) {
    if (!isCidr(addr)) {
      errors.push({ field, message: `"${addr}" is not a valid IPv4 CIDR (e.g. 10.0.0.0/24) or *` });
    }
  }
  return errors;
}

function validateAddressOrServiceTagList(addresses: string[], field: string): ValidationError[] {
  const errors: ValidationError[] = [];
  for (const addr of addresses) {
    if (!isCidrOrServiceTag(addr)) {
      errors.push({ field, message: `"${addr}" is not a valid IPv4 CIDR, *, or Azure service tag (e.g. AzureCloud, Storage.WestEurope)` });
    }
  }
  return errors;
}

function validateIpGroupList(
  groups: string[],
  ipGroupMap: Record<string, string[]>,
  field: string
): ValidationError[] {
  return groups
    .filter((g) => !(g in ipGroupMap))
    .map((g) => ({ field, message: `"${g}" is not a defined IP group` }));
}

function validateFqdnList(fqdns: string[], allowWildcard: boolean, field: string): ValidationError[] {
  const tester = allowWildcard ? isFqdnOrWildcard : isFqdn;
  const errors: ValidationError[] = [];
  for (const f of fqdns) {
    if (!tester(f)) {
      const hint = allowWildcard
        ? 'e.g. google.com or *.google.com'
        : 'Full domain only — no wildcards (e.g. google.com)';
      errors.push({ field, message: `"${f}" is not a valid FQDN — ${hint}` });
    }
  }
  return errors;
}

function isValidPort(s: string): boolean {
  if (s === '*') return true;
  const range = s.match(/^(\d+)-(\d+)$/);
  if (range) {
    const lo = +range[1], hi = +range[2];
    return lo >= 1 && lo <= 65535 && hi >= 1 && hi <= 65535 && lo < hi;
  }
  const n = Number(s);
  return Number.isInteger(n) && n >= 1 && n <= 65535 && String(n) === s;
}

function isValidSinglePort(s: string): boolean {
  if (!s) return true;
  const n = Number(s);
  return Number.isInteger(n) && n >= 1 && n <= 65535 && String(n) === s;
}

function validatePortList(ports: string[], field: string): ValidationError[] {
  return ports
    .filter((p) => !isValidPort(p))
    .map((p) => ({ field, message: `"${p}" is not a valid port — use a number (80), range (8080-8090), or *` }));
}

function validateNetworkProtocols(protocols: string[], field: string): ValidationError[] {
  return protocols
    .filter((p) => !NETWORK_PROTOCOLS.has(p))
    .map((p) => ({ field, message: `"${p}" is not a valid network protocol — use TCP, UDP, ICMP, or Any` }));
}

function validateDnatProtocols(protocols: string[], field: string): ValidationError[] {
  return protocols
    .filter((p) => !DNAT_PROTOCOLS.has(p))
    .map((p) => ({ field, message: `"${p}" is not a valid DNAT protocol — use TCP or UDP` }));
}

function validateAppProtocols(protocols: unknown[], field: string): ValidationError[] {
  const errors: ValidationError[] = [];
  for (const p of protocols) {
    if (typeof p === 'string') {
      // string form "Type:Port"
      const m = p.match(/^([A-Za-z]+):(\d+)$/);
      if (!m || !APP_PROTOCOL_TYPES.has(m[1]) || +m[2] < 1 || +m[2] > 65535) {
        errors.push({ field, message: `"${p}" is not a valid application protocol — use Http, Https, or Mssql with a valid port (e.g. Https:443)` });
      }
    } else if (typeof p === 'object' && p !== null) {
      const proto = p as Record<string, unknown>;
      if (!APP_PROTOCOL_TYPES.has(proto.type as string)) {
        errors.push({ field, message: `"${proto.type}" is not a valid application protocol type — use Http, Https, or Mssql` });
      }
      if (typeof proto.port !== 'number' || proto.port < 1 || proto.port > 65535) {
        errors.push({ field, message: `Protocol port must be a number between 1 and 65535` });
      }
    }
  }
  return errors;
}

/**
 * Validate a rule body's address and FQDN fields against the ip_group_map
 * and formatting rules. Returns an array of validation errors.
 */
export function validateRuleFields(
  body: unknown,
  rcType: RuleCollectionType,
  ipGroupMap: Record<string, string[]>
): ValidationError[] {
  const rule = body as Record<string, string[] | string | undefined>;
  const errors: ValidationError[] = [];

  // ── Name slug ──────────────────────────────────────────────────────────────
  const nameErr = validateSlug(String(rule.name ?? ''), 'name');
  if (nameErr) errors.push(nameErr);

  // ── Source addresses vs IP groups (mutually exclusive) ────────────────────
  const srcAddresses = (rule.source_addresses as string[]) ?? [];
  const srcIpGroups  = (rule.source_ip_groups  as string[]) ?? [];
  if (srcAddresses.length > 0 && srcIpGroups.length > 0) {
    errors.push({ field: 'source_addresses', message: 'Cannot use both source addresses and source IP groups — choose one' });
  }
  errors.push(...validateCidrList(srcAddresses, 'source_addresses'));
  errors.push(...validateIpGroupList(srcIpGroups, ipGroupMap, 'source_ip_groups'));

  if (rcType === 'NatRuleCollection') {
    // ── DNAT protocols ─────────────────────────────────────────────────────
    const protocols = (rule.protocols as string[]) ?? [];
    if (protocols.length === 0) {
      errors.push({ field: 'protocols', message: 'At least one protocol is required' });
    } else {
      errors.push(...validateDnatProtocols(protocols, 'protocols'));
    }

    // ── DNAT ports ─────────────────────────────────────────────────────────
    const dstPort = String(rule.destination_port ?? '');
    if (dstPort && !isValidSinglePort(dstPort)) {
      errors.push({ field: 'destination_port', message: `"${dstPort}" is not a valid port number (1–65535)` });
    }
    const transPort = String(rule.translated_port ?? '');
    if (transPort && !isValidSinglePort(transPort)) {
      errors.push({ field: 'translated_port', message: `"${transPort}" is not a valid port number (1–65535)` });
    }

    // ── DNAT-specific: single IP fields ────────────────────────────────────
    const dest = String(rule.destination_address ?? '');
    if (dest && !isIpv4(dest)) {
      errors.push({ field: 'destination_address', message: `"${dest}" is not a valid IPv4 address` });
    }
    const trans = String(rule.translated_address ?? '');
    if (trans && !isIpv4(trans)) {
      errors.push({ field: 'translated_address', message: `"${trans}" is not a valid IPv4 address` });
    }
  } else if (rcType === 'NetworkRuleCollection') {
    // ── Network protocols ──────────────────────────────────────────────────
    const protocols = (rule.protocols as string[]) ?? [];
    if (protocols.length === 0) {
      errors.push({ field: 'protocols', message: 'At least one protocol is required' });
    } else {
      errors.push(...validateNetworkProtocols(protocols, 'protocols'));
    }

    // ── Network ports ──────────────────────────────────────────────────────
    errors.push(...validatePortList((rule.destination_ports as string[]) ?? [], 'destination_ports'));

    // ── Network destination: addresses / IP groups / FQDNs are mutually exclusive ─
    const dstAddresses = (rule.destination_addresses as string[]) ?? [];
    const dstIpGroups  = (rule.destination_ip_groups  as string[]) ?? [];
    const dstFqdns     = (rule.destination_fqdns      as string[]) ?? [];
    const dstUsed = (dstAddresses.length > 0 ? 1 : 0) + (dstIpGroups.length > 0 ? 1 : 0) + (dstFqdns.length > 0 ? 1 : 0);
    if (dstUsed > 1) {
      errors.push({ field: 'destination_addresses', message: 'Destination addresses, IP groups, and FQDNs are mutually exclusive — choose only one' });
    }
    errors.push(...validateAddressOrServiceTagList(dstAddresses, 'destination_addresses'));
    errors.push(...validateIpGroupList(dstIpGroups, ipGroupMap, 'destination_ip_groups'));
    errors.push(...validateFqdnList(dstFqdns, false, 'destination_fqdns'));
  } else {
    // ── Application protocols ──────────────────────────────────────────────
    const protocols = (rule.protocols as unknown[]) ?? [];
    if (protocols.length === 0) {
      errors.push({ field: 'protocols', message: 'At least one protocol is required' });
    } else {
      errors.push(...validateAppProtocols(protocols, 'protocols'));
    }

    // ── Application-specific ──────────────────────────────────────────────
    errors.push(...validateFqdnList((rule.destination_fqdns as string[]) ?? [], true, 'destination_fqdns'));
  }

  return errors;
}

export interface ValidationError {
  field: string;
  message: string;
}

/**
 * Check whether a priority is already used by any existing RCG.
 * Returns the conflicting RCG name or null.
 */
export function findPriorityConflict(
  rcgs: RuleCollectionGroup[],
  priority: number,
  excludeId?: string
): string | null {
  const conflicting = rcgs.find(
    (rcg) => rcg.priority === priority && rcg.id !== excludeId
  );
  return conflicting?.rule_collection_group_name ?? null;
}

/**
 * Validate a CreateRcgPayload structurally.
 */
export function validateCreateRcg(
  body: unknown,
  rcgs: RuleCollectionGroup[]
): ValidationError[] {
  const errors: ValidationError[] = [];
  const payload = body as Record<string, unknown>;

  if (!payload.rule_collection_group_name || typeof payload.rule_collection_group_name !== 'string') {
    errors.push({ field: 'rule_collection_group_name', message: 'Name is required' });
  } else {
    const slugErr = validateSlug(payload.rule_collection_group_name as string, 'rule_collection_group_name');
    if (slugErr) errors.push(slugErr);
  }

  const priority = Number(payload.priority);
  if (!priority || isNaN(priority) || priority < 100 || priority > 65000) {
    errors.push({ field: 'priority', message: 'Priority must be between 100 and 65000' });
  } else {
    const conflict = findPriorityConflict(rcgs, priority);
    if (conflict) {
      errors.push({
        field: 'priority',
        message: `Priority ${priority} is already used by "${conflict}"`,
      });
    }
  }

  if (!payload.initial_rule_collection || typeof payload.initial_rule_collection !== 'object') {
    errors.push({
      field: 'initial_rule_collection',
      message: 'At least one rule collection is required when creating a new group',
    });
  } else {
    const rc = payload.initial_rule_collection as Record<string, unknown>;
    if (!rc.name) {
      errors.push({ field: 'initial_rule_collection.name', message: 'Rule collection name is required' });
    } else {
      const rcNameErr = validateSlug(rc.name as string, 'initial_rule_collection.name');
      if (rcNameErr) errors.push(rcNameErr);
    }
    if (!rc.type) errors.push({ field: 'initial_rule_collection.type', message: 'Rule collection type is required' });
    if (!rc.action) errors.push({ field: 'initial_rule_collection.action', message: 'Rule collection action is required' });
    const rcPriority = Number(rc.rule_priority);
    if (!rcPriority || isNaN(rcPriority)) {
      errors.push({ field: 'initial_rule_collection.rule_priority', message: 'Rule collection priority is required' });
    }
    if (!Array.isArray(rc.rules) || rc.rules.length === 0) {
      errors.push({
        field: 'initial_rule_collection.rules',
        message: 'At least one rule is required in the initial rule collection',
      });
    }
  }

  return errors;
}

const RC_TYPE_LABELS: Record<RuleCollectionType, string> = {
  NetworkRuleCollection: 'network',
  ApplicationRuleCollection: 'application',
  NatRuleCollection: 'DNAT/NAT',
};

/**
 * Discriminate the submitted rule body's type and verify it matches the
 * parent rule collection's type.
 *
 * Discriminator logic:
 *   - DNAT rule    → body has `translated_port`
 *   - Application  → protocols array contains strings in "Type:Port" format
 *   - Network      → everything else
 */
export function validateRuleMatchesCollectionType(
  body: unknown,
  rcType: RuleCollectionType
): ValidationError | null {
  const rule = body as Record<string, unknown>;

  let submittedType: RuleCollectionType;

  if ('translated_port' in rule) {
    submittedType = 'NatRuleCollection';
  } else {
    const protocols = rule.protocols as unknown[] | undefined;
    const hasAppProtocol = Array.isArray(protocols) && protocols.some((p) => {
      if (typeof p === 'string') return p.includes(':');
      if (typeof p === 'object' && p !== null) {
        const obj = p as Record<string, unknown>;
        return typeof obj.type === 'string' && APP_PROTOCOL_TYPES.has(obj.type);
      }
      return false;
    });
    submittedType = hasAppProtocol ? 'ApplicationRuleCollection' : 'NetworkRuleCollection';
  }

  if (submittedType !== rcType) {
    return {
      field: 'rule',
      message: `Cannot add a ${RC_TYPE_LABELS[submittedType]} rule to a ${RC_TYPE_LABELS[rcType]} rule collection`,
    };
  }

  return null;
}
