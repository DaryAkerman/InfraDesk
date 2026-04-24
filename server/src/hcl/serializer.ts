import type {
  RuleCollectionGroup,
  RuleCollection,
  AnyRule,
  NetworkRule,
  ApplicationRule,
  DnatRule,
} from '../types/firewall.js';

// ─── Primitive Helpers ────────────────────────────────────────────────────────

function indent(level: number): string {
  return '  '.repeat(level);
}

function serializeString(s: string): string {
  return `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function serializeStringArray(arr: string[], level: number): string {
  if (arr.length === 0) return '[]';
  const items = arr.map((s) => `${indent(level + 1)}${serializeString(s)}`).join(',\n');
  return `[\n${items}\n${indent(level)}]`;
}

function serializeBool(b: boolean): string {
  return b ? 'true' : 'false';
}

// ─── Rule Serializers ─────────────────────────────────────────────────────────

function serializeNetworkRule(rule: NetworkRule, level: number): string {
  const lines: string[] = [];
  const ind = indent(level);
  const ind1 = indent(level + 1);

  lines.push(`${ind}{`);
  lines.push(`${ind1}name                  = ${serializeString(rule.name)}`);
  if (rule.description) {
    lines.push(`${ind1}description           = ${serializeString(rule.description)}`);
  }
  if (rule.protocols.length > 0) {
    lines.push(`${ind1}protocols             = ${serializeStringArray(rule.protocols, level + 1)}`);
  }
  if (rule.source_addresses && rule.source_addresses.length > 0) {
    lines.push(`${ind1}source_addresses      = ${serializeStringArray(rule.source_addresses, level + 1)}`);
  }
  if (rule.source_ip_groups && rule.source_ip_groups.length > 0) {
    lines.push(`${ind1}source_ip_groups      = ${serializeStringArray(rule.source_ip_groups, level + 1)}`);
  }
  if (rule.destination_addresses && rule.destination_addresses.length > 0) {
    lines.push(`${ind1}destination_addresses = ${serializeStringArray(rule.destination_addresses, level + 1)}`);
  }
  if (rule.destination_ip_groups && rule.destination_ip_groups.length > 0) {
    lines.push(`${ind1}destination_ip_groups = ${serializeStringArray(rule.destination_ip_groups, level + 1)}`);
  }
  if (rule.destination_fqdns && rule.destination_fqdns.length > 0) {
    lines.push(`${ind1}destination_fqdns     = ${serializeStringArray(rule.destination_fqdns, level + 1)}`);
  }
  if (rule.destination_ports.length > 0) {
    lines.push(`${ind1}destination_ports     = ${serializeStringArray(rule.destination_ports, level + 1)}`);
  }
  lines.push(`${ind}}`);
  return lines.join('\n');
}

function serializeAppRule(rule: ApplicationRule, level: number): string {
  const lines: string[] = [];
  const ind = indent(level);
  const ind1 = indent(level + 1);

  // Serialize protocols back to "Type:Port" format
  const protoStrings = rule.protocols.map((p) => `${p.type}:${p.port}`);

  lines.push(`${ind}{`);
  lines.push(`${ind1}name             = ${serializeString(rule.name)}`);
  if (rule.description) {
    lines.push(`${ind1}description      = ${serializeString(rule.description)}`);
  }
  if (protoStrings.length > 0) {
    lines.push(`${ind1}protocols        = ${serializeStringArray(protoStrings, level + 1)}`);
  }
  if (rule.source_addresses && rule.source_addresses.length > 0) {
    lines.push(`${ind1}source_addresses = ${serializeStringArray(rule.source_addresses, level + 1)}`);
  }
  if (rule.source_ip_groups && rule.source_ip_groups.length > 0) {
    lines.push(`${ind1}source_ip_groups = ${serializeStringArray(rule.source_ip_groups, level + 1)}`);
  }
  if (rule.destination_fqdns && rule.destination_fqdns.length > 0) {
    lines.push(`${ind1}destination_fqdns     = ${serializeStringArray(rule.destination_fqdns, level + 1)}`);
  }
  if (rule.destination_urls && rule.destination_urls.length > 0) {
    lines.push(`${ind1}destination_urls      = ${serializeStringArray(rule.destination_urls, level + 1)}`);
  }
  if (rule.destination_fqdn_tags && rule.destination_fqdn_tags.length > 0) {
    lines.push(`${ind1}destination_fqdn_tags = ${serializeStringArray(rule.destination_fqdn_tags, level + 1)}`);
  }
  if (rule.destination_addresses && rule.destination_addresses.length > 0) {
    lines.push(`${ind1}destination_addresses = ${serializeStringArray(rule.destination_addresses, level + 1)}`);
  }
  if (rule.terminate_tls !== undefined) {
    lines.push(`${ind1}terminate_tls    = ${serializeBool(rule.terminate_tls)}`);
  }
  if (rule.web_categories && rule.web_categories.length > 0) {
    lines.push(`${ind1}web_categories   = ${serializeStringArray(rule.web_categories, level + 1)}`);
  }
  lines.push(`${ind}}`);
  return lines.join('\n');
}

function serializeDnatRule(rule: DnatRule, level: number): string {
  const lines: string[] = [];
  const ind = indent(level);
  const ind1 = indent(level + 1);

  lines.push(`${ind}{`);
  lines.push(`${ind1}name                 = ${serializeString(rule.name)}`);
  if (rule.description) {
    lines.push(`${ind1}description          = ${serializeString(rule.description)}`);
  }
  lines.push(`${ind1}protocols            = ${serializeStringArray(rule.protocols, level + 1)}`);
  lines.push(`${ind1}source_addresses     = ${serializeStringArray(rule.source_addresses, level + 1)}`);
  lines.push(`${ind1}destination_address  = ${serializeString(rule.destination_address)}`);
  lines.push(`${ind1}destination_port     = ${serializeString(rule.destination_port)}`);
  if (rule.translated_address) {
    lines.push(`${ind1}translated_address   = ${serializeString(rule.translated_address)}`);
  }
  if (rule.translated_fqdn) {
    lines.push(`${ind1}translated_fqdn      = ${serializeString(rule.translated_fqdn)}`);
  }
  lines.push(`${ind1}translated_port      = ${serializeString(rule.translated_port)}`);
  lines.push(`${ind}}`);
  return lines.join('\n');
}

function serializeRule(rule: AnyRule, type: RuleCollection['type'], level: number): string {
  if (type === 'NetworkRuleCollection') return serializeNetworkRule(rule as NetworkRule, level);
  if (type === 'NatRuleCollection') return serializeDnatRule(rule as DnatRule, level);
  return serializeAppRule(rule as ApplicationRule, level);
}

// ─── Rule Collection Serializer ───────────────────────────────────────────────

function serializeRuleCollection(rc: RuleCollection, level: number): string {
  const lines: string[] = [];
  const ind = indent(level);
  const ind1 = indent(level + 1);

  // Map type back to the short form used in tfvars
  const typeStr =
    rc.type === 'NetworkRuleCollection'
      ? 'network'
      : rc.type === 'NatRuleCollection'
        ? 'nat'
        : 'application';

  lines.push(`${ind}${serializeString(rc.name)} = {`);
  lines.push(`${ind1}type          = ${serializeString(typeStr)}`);
  lines.push(`${ind1}action        = ${serializeString(rc.action)}`);
  lines.push(`${ind1}rule_priority = ${rc.rule_priority}`);
  lines.push(`${ind1}rules = [`);

  for (let i = 0; i < rc.rules.length; i++) {
    const serialized = serializeRule(rc.rules[i], rc.type, level + 2);
    lines.push(i < rc.rules.length - 1 ? serialized + ',' : serialized);
  }

  lines.push(`${ind1}]`);
  lines.push(`${ind}}`);
  return lines.join('\n');
}

// ─── RCG Serializer ───────────────────────────────────────────────────────────

function serializeRcg(rcg: RuleCollectionGroup, level: number): string {
  const lines: string[] = [];
  const ind = indent(level);
  const ind1 = indent(level + 1);

  lines.push(`${ind}${serializeString(rcg.rule_collection_group_name)} = {`);
  lines.push(`${ind1}priority = ${rcg.priority}`);

  for (const rc of rcg.rule_collections) {
    lines.push(serializeRuleCollection(rc, level + 1));
  }

  lines.push(`${ind}}`);
  return lines.join('\n');
}

// ─── Top-Level Serializer ─────────────────────────────────────────────────────

/**
 * Serialize the full rule_collection_group_config variable block to HCL text.
 * Uses the real tfvars format: rule collections are direct children of each RCG,
 * with no `config` wrapper and no `rule_collection_group_name`/`firewall_policy_id` fields.
 */
export function serializeRuleCollectionGroups(rcgs: RuleCollectionGroup[]): string {
  if (rcgs.length === 0) {
    return 'rule_collection_group_config = {}';
  }

  const lines: string[] = ['rule_collection_group_config = {'];
  for (const rcg of rcgs) {
    lines.push(serializeRcg(rcg, 1));
  }
  lines.push('}');
  return lines.join('\n');
}
