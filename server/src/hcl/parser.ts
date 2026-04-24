import { parse as hcl2json } from '@cdktf/hcl2json';
import { v5 as uuidv5 } from 'uuid';
import type {
  RuleCollectionGroup,
  RuleCollection,
  AnyRule,
  NetworkRule,
  ApplicationRule,
  DnatRule,
  RuleCollectionType,
  RuleCollectionAction,
} from '../types/firewall.js';

/**
 * Find the end of a top-level HCL block starting at `startIndex`.
 * Scans forward tracking brace depth until depth returns to 0.
 */
function findBlockEnd(content: string, startIndex: number): number {
  let depth = 0;
  let inString = false;
  let escape = false;

  for (let i = startIndex; i < content.length; i++) {
    const ch = content[i];
    if (escape) { escape = false; continue; }
    if (ch === '\\' && inString) { escape = true; continue; }
    if (ch === '"') { inString = !inString; continue; }
    if (inString) continue;
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return i + 1;
    }
  }
  return content.length;
}

/**
 * Extract the first occurrence of `varName = { ... }` from raw HCL text.
 * Returns the extracted block string, or null if not found.
 */
function extractFirstBlock(content: string, varName: string): string | null {
  const regex = new RegExp(`^${varName}\\s*=\\s*\\{`, 'm');
  const match = regex.exec(content);
  if (!match) return null;
  const braceIndex = content.indexOf('{', match.index);
  const blockEnd = findBlockEnd(content, braceIndex);
  return `${varName} = ${content.slice(braceIndex, blockEnd)}`;
}

/**
 * Parse the application protocol string format "Https:443" → { type: 'Https', port: 443 }
 */
function parseAppProtocol(proto: string) {
  const [type, portStr] = proto.split(':');
  return { type: type as 'Http' | 'Https' | 'Mssql', port: parseInt(portStr, 10) };
}

/**
 * Parse a raw HCL JSON rule object into a typed rule based on collection type.
 */
function parseRule(raw: Record<string, unknown>, type: RuleCollectionType): AnyRule {
  if (type === 'NetworkRuleCollection') {
    const rule: NetworkRule = {
      name: String(raw.name ?? ''),
      description: raw.description ? String(raw.description) : undefined,
      source_addresses: (raw.source_addresses as string[]) ?? [],
      destination_ports: (raw.destination_ports as string[]) ?? [],
      protocols: (raw.protocols as NetworkRule['protocols']) ?? [],
      source_ip_groups: (raw.source_ip_groups as string[]) ?? [],
      destination_ip_groups: (raw.destination_ip_groups as string[]) ?? [],
      destination_addresses: (raw.destination_addresses as string[]) ?? [],
      destination_fqdns: (raw.destination_fqdns as string[]) ?? [],
    };
    return rule;
  }

  if (type === 'NatRuleCollection') {
    const rule: DnatRule = {
      name: String(raw.name ?? ''),
      description: raw.description ? String(raw.description) : undefined,
      source_addresses: (raw.source_addresses as string[]) ?? [],
      destination_address: String(raw.destination_address ?? ''),
      destination_port: String(raw.destination_port ?? ''),
      protocols: (raw.protocols as DnatRule['protocols']) ?? [],
      translated_address: raw.translated_address ? String(raw.translated_address) : undefined,
      translated_fqdn: raw.translated_fqdn ? String(raw.translated_fqdn) : undefined,
      translated_port: String(raw.translated_port ?? ''),
    };
    return rule;
  }

  // ApplicationRuleCollection
  const rawProtocols = (raw.protocols as string[]) ?? [];
  const rule: ApplicationRule = {
    name: String(raw.name ?? ''),
    description: raw.description ? String(raw.description) : undefined,
    source_addresses: (raw.source_addresses as string[]) ?? [],
    source_ip_groups: (raw.source_ip_groups as string[]) ?? [],
    destination_addresses: (raw.destination_addresses as string[]) ?? [],
    destination_urls: (raw.destination_urls as string[]) ?? [],
    destination_fqdns: (raw.destination_fqdns as string[]) ?? [],
    destination_fqdn_tags: (raw.destination_fqdn_tags as string[]) ?? [],
    protocols: rawProtocols.map(parseAppProtocol),
    terminate_tls: raw.terminate_tls ? Boolean(raw.terminate_tls) : undefined,
    web_categories: (raw.web_categories as string[]) ?? [],
  };
  return rule;
}

/**
 * Normalize the rule collection type from various tfvars representations.
 */
function normalizeType(raw: string): RuleCollectionType {
  const lower = raw.toLowerCase();
  if (lower === 'network' || lower === 'networkrulecollection') return 'NetworkRuleCollection';
  if (lower === 'application' || lower === 'applicationrulecollection') return 'ApplicationRuleCollection';
  if (lower === 'nat' || lower === 'natrulecollection' || lower === 'dnat') return 'NatRuleCollection';
  return 'NetworkRuleCollection';
}

/**
 * Determine if a raw object is a rule collection by checking for the presence
 * of known rule collection fields.
 */
function isRuleCollectionObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const obj = value as Record<string, unknown>;
  return 'rules' in obj || 'type' in obj || 'action' in obj || 'rule_priority' in obj;
}

export interface ParsedTfvars {
  rcgs: RuleCollectionGroup[];
  ipGroups: Record<string, string[]>;
}

// Stable namespace for deterministic UUID generation scoped to this app.
const PARSER_NAMESPACE = '6ba7b810-9dad-11d1-80b4-00c04fd430c8';

// Produce a stable UUID from a name so the same RCG/RC always gets the same ID
// across parses, keeping client-held IDs valid after a server-side re-read.
function stableId(name: string): string {
  return uuidv5(name, PARSER_NAMESPACE);
}

/**
 * Parse rule collections from an RCG object.
 *
 * Supports two formats:
 *  - New (real) format: rule collections are direct children of the RCG object
 *    alongside a `priority` key. Non-object and metadata keys are skipped.
 *  - Old (legacy) format: rule collections are nested under a `config` sub-map.
 */
function parseRuleCollections(
  rcgName: string,
  rcg: Record<string, unknown>
): RuleCollection[] {
  const ruleCollections: RuleCollection[] = [];

  // Legacy format: config sub-map
  const configMap = rcg.config as Record<string, unknown> | undefined;
  if (configMap && typeof configMap === 'object' && !Array.isArray(configMap)) {
    for (const [rcName, rcRaw] of Object.entries(configMap)) {
      const rc = rcRaw as Record<string, unknown>;
      const type = normalizeType(String(rc.type ?? 'network'));
      const rawRules = (rc.rules as Record<string, unknown>[]) ?? [];

      ruleCollections.push({
        id: stableId(`${rcgName}::${rcName}`),
        name: rcName,
        type,
        action: (String(rc.action ?? 'Allow')) as RuleCollectionAction,
        rule_priority: Number(rc.rule_priority ?? 100),
        rules: rawRules.map((r) => parseRule(r, type)),
      });
    }
    return ruleCollections;
  }

  // New (real) format: rule collections are direct children, skip metadata keys
  const METADATA_KEYS = new Set(['priority', 'rule_collection_group_name', 'firewall_policy_id']);
  for (const [rcName, rcRaw] of Object.entries(rcg)) {
    if (METADATA_KEYS.has(rcName)) continue;
    if (!isRuleCollectionObject(rcRaw)) continue;

    const rc = rcRaw as Record<string, unknown>;
    const type = normalizeType(String(rc.type ?? 'network'));
    const rawRules = (rc.rules as Record<string, unknown>[]) ?? [];

    ruleCollections.push({
      id: stableId(`${rcgName}::${rcName}`),
      name: rcName,
      type,
      action: (String(rc.action ?? 'Allow')) as RuleCollectionAction,
      rule_priority: Number(rc.rule_priority ?? 100),
      rules: rawRules.map((r) => parseRule(r, type)),
    });
  }

  return ruleCollections;
}

/**
 * Parse the full tfvars file content and extract rule collection groups
 * and the ip_group_map variable.
 *
 * @param hclContent - Raw HCL tfvars file text
 * @param policyId - The firewall policy ID to assign if not present in file
 */
export async function parseTfvars(
  hclContent: string,
  policyId: string
): Promise<ParsedTfvars> {
  // The real tfvars file may contain multiple top-level blocks with the same
  // variable name (e.g. two `rule_collection_group_config` blocks, two
  // `appgw_configuration` blocks, etc.). Standard HCL parsers reject duplicate
  // attributes. To avoid this we extract only the blocks we care about —
  // the first `rule_collection_group_config` (or legacy `rule_collection_groups`)
  // and the first `ip_group_map` — and parse just that minimal snippet.
  const rcgBlock =
    extractFirstBlock(hclContent, 'rule_collection_group_config') ??
    extractFirstBlock(hclContent, 'rule_collection_groups');
  const ipGroupBlock = extractFirstBlock(hclContent, 'ip_group_map');

  const snippet = [ipGroupBlock, rcgBlock].filter(Boolean).join('\n\n');

  let json: Record<string, unknown>;

  try {
    json = await hcl2json('tfvars.hcl', snippet || hclContent) as Record<string, unknown>;
  } catch (err) {
    throw new Error(`Failed to parse HCL content: ${(err as Error).message}`);
  }

  // ── ip_group_map ───────────────────────────────────────────────────────────
  const rawIpGroups = json.ip_group_map as Record<string, unknown> | undefined;
  const ipGroups: Record<string, string[]> = {};
  if (rawIpGroups && typeof rawIpGroups === 'object') {
    for (const [name, cidrs] of Object.entries(rawIpGroups)) {
      ipGroups[name] = (cidrs as string[]) ?? [];
    }
  }

  // ── rule_collection_group_config (real format) or rule_collection_groups (legacy) ──
  const rawRcgs = (
    json.rule_collection_group_config ?? json.rule_collection_groups
  ) as Record<string, unknown> | undefined;

  if (!rawRcgs || typeof rawRcgs !== 'object') {
    return { rcgs: [], ipGroups };
  }

  const rcgs: RuleCollectionGroup[] = [];

  for (const [rcgName, rcgRaw] of Object.entries(rawRcgs)) {
    const rcg = rcgRaw as Record<string, unknown>;

    rcgs.push({
      id: stableId(String(rcg.rule_collection_group_name ?? rcgName)),
      rule_collection_group_name: String(rcg.rule_collection_group_name ?? rcgName),
      firewall_policy_id: String(rcg.firewall_policy_id ?? policyId),
      priority: Number(rcg.priority ?? 100),
      rule_collections: parseRuleCollections(rcgName, rcg),
    });
  }

  return { rcgs, ipGroups };
}
