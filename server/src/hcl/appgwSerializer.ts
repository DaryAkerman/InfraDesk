import type {
  AppGwEntry,
  AppGwBackendPool,
  AppGwHttpSettings,
  AppGwListener,
  AppGwListenerWaf,
  AppGwRoutingRule,
  AppGwProbe,
  AppGwRewriteRuleSet,
} from '../types/appgw.js';
import { serializeCustomRules } from './wafPolicySerializer.js';

// ─── Primitive Helpers ────────────────────────────────────────────────────────

function ind(level: number): string {
  return '  '.repeat(level);
}

function str(s: string): string {
  return `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function strArray(arr: string[], level: number): string {
  if (arr.length === 0) return '[]';
  const items = arr.map((s) => `${ind(level + 1)}${str(s)}`).join(',\n');
  return `[\n${items}\n${ind(level)}]`;
}

// ─── Sub-Section Serializers ──────────────────────────────────────────────────

function serializeBackendPool(pool: AppGwBackendPool, level: number): string {
  const lines: string[] = [];
  lines.push(`${ind(level)}backend_address_pool = {`);
  lines.push(`${ind(level + 1)}name = ${str(pool.name)}`);
  if (pool.fqdns && pool.fqdns.length > 0) {
    lines.push(`${ind(level + 1)}fqdns = ${strArray(pool.fqdns, level + 1)}`);
  }
  if (pool.ip_addresses && pool.ip_addresses.length > 0) {
    lines.push(`${ind(level + 1)}ip_addresses = ${strArray(pool.ip_addresses, level + 1)}`);
  }
  lines.push(`${ind(level)}}`);
  return lines.join('\n');
}

function serializeHttpSettings(settings: AppGwHttpSettings, level: number): string {
  const lines: string[] = [];
  lines.push(`${ind(level)}backend_http_settings = {`);
  lines.push(`${ind(level + 1)}name     = ${str(settings.name)}`);
  lines.push(`${ind(level + 1)}protocol = ${str(settings.protocol)}`);
  lines.push(`${ind(level + 1)}port     = ${settings.port}`);
  if (settings.host_name !== undefined) {
    lines.push(`${ind(level + 1)}host_name = ${str(settings.host_name)}`);
  }
  if (settings.pick_host_name_from_backend_address !== undefined) {
    lines.push(`${ind(level + 1)}pick_host_name_from_backend_address = ${settings.pick_host_name_from_backend_address}`);
  }
  if (settings.path !== undefined) {
    lines.push(`${ind(level + 1)}path = ${str(settings.path)}`);
  }
  lines.push(`${ind(level)}}`);
  return lines.join('\n');
}

function serializeListenerWaf(waf: AppGwListenerWaf, level: number): string {
  const lines: string[] = [];
  lines.push(`${ind(level)}waf = {`);
  if (waf.mode !== undefined) lines.push(`${ind(level + 1)}mode          = ${str(waf.mode)}`);
  if (waf.owasp_version !== undefined) lines.push(`${ind(level + 1)}owasp_version = ${str(waf.owasp_version)}`);

  if (waf.disabled_rules && Object.keys(waf.disabled_rules).length > 0) {
    lines.push(`${ind(level + 1)}disabled_rules = {`);
    for (const [group, ids] of Object.entries(waf.disabled_rules)) {
      const idList = ids.length === 0 ? '[]' : `[${ids.join(', ')}]`;
      lines.push(`${ind(level + 2)}${str(group)} = ${idList}`);
    }
    lines.push(`${ind(level + 1)}}`);
  }

  if (waf.exclusions && waf.exclusions.length > 0) {
    lines.push(`${ind(level + 1)}exclusions = [`);
    for (let i = 0; i < waf.exclusions.length; i++) {
      const ex = waf.exclusions[i];
      const exLines: string[] = [];
      exLines.push(`${ind(level + 2)}{`);
      exLines.push(`${ind(level + 3)}match_variable          = ${str(ex.match_variable)}`);
      exLines.push(`${ind(level + 3)}selector                = ${str(ex.selector)}`);
      exLines.push(`${ind(level + 3)}selector_match_operator = ${str(ex.selector_match_operator)}`);
      exLines.push(`${ind(level + 2)}}`);
      const block = exLines.join('\n');
      lines.push(i < waf.exclusions.length - 1 ? block + ',' : block);
    }
    lines.push(`${ind(level + 1)}]`);
  }

  if (waf.custom_rules && waf.custom_rules.length > 0) {
    lines.push(serializeCustomRules(waf.custom_rules, level + 1));
  }

  lines.push(`${ind(level)}}`);
  return lines.join('\n');
}

function serializeListener(listener: AppGwListener, level: number): string {
  const lines: string[] = [];
  lines.push(`${ind(level)}{`);
  lines.push(`${ind(level + 1)}name     = ${str(listener.name)}`);
  lines.push(`${ind(level + 1)}protocol = ${str(listener.protocol)}`);
  lines.push(`${ind(level + 1)}host_names = ${strArray(listener.host_names, level + 1)}`);
  if (listener.frontend_type !== undefined) {
    lines.push(`${ind(level + 1)}frontend_type = ${str(listener.frontend_type)}`);
  }
  if (listener.waf !== undefined) {
    lines.push(serializeListenerWaf(listener.waf, level + 1));
  }
  lines.push(`${ind(level)}}`);
  return lines.join('\n');
}

function serializeListeners(listeners: AppGwListener[], level: number): string {
  const lines: string[] = [];
  lines.push(`${ind(level)}listeners = [`);
  for (let i = 0; i < listeners.length; i++) {
    const serialized = serializeListener(listeners[i], level + 1);
    lines.push(i < listeners.length - 1 ? serialized + ',' : serialized);
  }
  lines.push(`${ind(level)}]`);
  return lines.join('\n');
}

function serializeRoutingRule(rule: AppGwRoutingRule, level: number): string {
  const lines: string[] = [];
  lines.push(`${ind(level)}{`);
  lines.push(`${ind(level + 1)}name               = ${str(rule.name)}`);
  lines.push(`${ind(level + 1)}http_listener_name = ${str(rule.http_listener_name)}`);
  lines.push(`${ind(level + 1)}priority           = ${rule.priority}`);
  lines.push(`${ind(level)}}`);
  return lines.join('\n');
}

function serializeRoutingRules(rules: AppGwRoutingRule[], level: number): string {
  const lines: string[] = [];
  lines.push(`${ind(level)}request_routing_rules = [`);
  for (let i = 0; i < rules.length; i++) {
    const serialized = serializeRoutingRule(rules[i], level + 1);
    lines.push(i < rules.length - 1 ? serialized + ',' : serialized);
  }
  lines.push(`${ind(level)}]`);
  return lines.join('\n');
}

function serializeProbe(probe: AppGwProbe, level: number): string {
  const lines: string[] = [];
  lines.push(`${ind(level)}probe = {`);
  lines.push(`${ind(level + 1)}name                    = ${str(probe.name)}`);
  lines.push(`${ind(level + 1)}protocol                = ${str(probe.protocol)}`);
  lines.push(`${ind(level + 1)}path                    = ${str(probe.path)}`);
  lines.push(`${ind(level + 1)}interval                = ${probe.interval}`);
  lines.push(`${ind(level + 1)}timeout                 = ${probe.timeout}`);
  lines.push(`${ind(level + 1)}unhealthy_threshold     = ${probe.unhealthy_threshold}`);
  if (probe.pick_host_name_from_backend_http_settings !== undefined) {
    lines.push(`${ind(level + 1)}pick_host_name_from_backend_http_settings = ${probe.pick_host_name_from_backend_http_settings}`);
  }
  if (probe.host !== undefined) {
    lines.push(`${ind(level + 1)}host = ${str(probe.host)}`);
  }
  if (probe.match) {
    lines.push(`${ind(level + 1)}match = {`);
    lines.push(`${ind(level + 2)}status_code = ${strArray(probe.match.status_code, level + 2)}`);
    lines.push(`${ind(level + 1)}}`);
  }
  lines.push(`${ind(level)}}`);
  return lines.join('\n');
}

function serializeRewriteRuleSet(rws: AppGwRewriteRuleSet, level: number): string {
  const lines: string[] = [];
  lines.push(`${ind(level)}rewrite_rule_set = {`);
  lines.push(`${ind(level + 1)}name = ${str(rws.name)}`);
  lines.push(`${ind(level + 1)}rewrite_rules = [`);
  for (let i = 0; i < rws.rewrite_rules.length; i++) {
    const rule = rws.rewrite_rules[i];
    const rlines: string[] = [];
    rlines.push(`${ind(level + 2)}{`);
    rlines.push(`${ind(level + 3)}name          = ${str(rule.name)}`);
    rlines.push(`${ind(level + 3)}rule_sequence = ${rule.rule_sequence}`);
    rlines.push(`${ind(level + 3)}response_header_config = [`);
    for (let j = 0; j < rule.response_header_config.length; j++) {
      const hc = rule.response_header_config[j];
      const hline = `${ind(level + 4)}{ header_name = ${str(hc.header_name)}, header_value = ${str(hc.header_value)} }`;
      rlines.push(j < rule.response_header_config.length - 1 ? hline + ',' : hline);
    }
    rlines.push(`${ind(level + 3)}]`);
    rlines.push(`${ind(level + 2)}}`);
    const block = rlines.join('\n');
    lines.push(i < rws.rewrite_rules.length - 1 ? block + ',' : block);
  }
  lines.push(`${ind(level + 1)}]`);
  lines.push(`${ind(level)}}`);
  return lines.join('\n');
}

// ─── Entry Serializer ─────────────────────────────────────────────────────────

function serializeEntry(entry: AppGwEntry, level: number): string {
  const lines: string[] = [];
  lines.push(`${ind(level)}${str(entry.key)} = {`);
  lines.push(serializeBackendPool(entry.backend_address_pool, level + 1));
  lines.push(serializeHttpSettings(entry.backend_http_settings, level + 1));
  if (entry.probe) {
    lines.push(serializeProbe(entry.probe, level + 1));
  }
  lines.push(serializeListeners(entry.listeners, level + 1));
  lines.push(serializeRoutingRules(entry.request_routing_rules, level + 1));
  if (entry.rewrite_rule_set) {
    lines.push(serializeRewriteRuleSet(entry.rewrite_rule_set, level + 1));
  }
  lines.push(`${ind(level)}}`);
  return lines.join('\n');
}

// ─── Top-Level Serializer ─────────────────────────────────────────────────────

/**
 * Serialize the full appgw_configuration variable block to HCL text.
 */
export function serializeAppGwConfiguration(entries: AppGwEntry[]): string {
  if (entries.length === 0) {
    return 'appgw_configuration = {}';
  }

  const lines: string[] = ['appgw_configuration = {'];
  for (let i = 0; i < entries.length; i++) {
    const serialized = serializeEntry(entries[i], 1);
    // Add comma separator between entries (not after last)
    lines.push(i < entries.length - 1 ? serialized + ',' : serialized);
  }
  lines.push('}');
  return lines.join('\n');
}
