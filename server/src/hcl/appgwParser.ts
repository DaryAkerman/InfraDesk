import { parse as hcl2json } from '@cdktf/hcl2json';
import type {
  AppGwEntry,
  AppGwBackendPool,
  AppGwHttpSettings,
  AppGwListener,
  AppGwListenerWaf,
  AppGwListenerWafExclusion,
  AppGwRoutingRule,
  AppGwProbe,
  AppGwRewriteRuleSet,
  AppGwHeaderConfig,
} from '../types/appgw.js';
import { parseCustomRule } from './wafPolicyParser.js';

// ─── Block Extraction Helpers ─────────────────────────────────────────────────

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

function extractFirstBlock(content: string, varName: string): string | null {
  const regex = new RegExp(`^${varName}\\s*=\\s*\\{`, 'm');
  const match = regex.exec(content);
  if (!match) return null;
  const braceIndex = content.indexOf('{', match.index);
  const blockEnd = findBlockEnd(content, braceIndex);
  return `${varName} = ${content.slice(braceIndex, blockEnd)}`;
}

// ─── Sub-Type Parsers ─────────────────────────────────────────────────────────

function asStr(v: unknown): string {
  return String(v ?? '');
}

function asNum(v: unknown): number {
  return Number(v ?? 0);
}

function asBool(v: unknown): boolean {
  return v === true || v === 'true';
}

function asStrArray(v: unknown): string[] {
  if (Array.isArray(v)) return v.map(String);
  return [];
}

function parseBackendPool(raw: Record<string, unknown>): AppGwBackendPool {
  return {
    name: asStr(raw.name),
    fqdns: raw.fqdns ? asStrArray(raw.fqdns) : undefined,
    ip_addresses: raw.ip_addresses ? asStrArray(raw.ip_addresses) : undefined,
  };
}

function parseHttpSettings(raw: Record<string, unknown>): AppGwHttpSettings {
  const settings: AppGwHttpSettings = {
    name: asStr(raw.name),
    protocol: (raw.protocol as 'Http' | 'Https') ?? 'Https',
    port: asNum(raw.port),
  };
  if (raw.host_name !== undefined) settings.host_name = asStr(raw.host_name);
  if (raw.pick_host_name_from_backend_address !== undefined)
    settings.pick_host_name_from_backend_address = asBool(raw.pick_host_name_from_backend_address);
  if (raw.path !== undefined) settings.path = asStr(raw.path);
  return settings;
}

function parseListenerWaf(raw: Record<string, unknown>): AppGwListenerWaf {
  const waf: AppGwListenerWaf = {};
  if (raw.mode !== undefined) waf.mode = asStr(raw.mode);
  if (raw.owasp_version !== undefined) waf.owasp_version = asStr(raw.owasp_version);

  if (raw.disabled_rules && typeof raw.disabled_rules === 'object' && !Array.isArray(raw.disabled_rules)) {
    const dr: Record<string, number[]> = {};
    for (const [group, ids] of Object.entries(raw.disabled_rules as Record<string, unknown>)) {
      dr[group] = Array.isArray(ids) ? ids.map(Number) : [];
    }
    waf.disabled_rules = dr;
  }

  if (Array.isArray(raw.exclusions)) {
    waf.exclusions = (raw.exclusions as unknown[]).map((e): AppGwListenerWafExclusion => {
      const ex = e as Record<string, unknown>;
      return {
        match_variable: asStr(ex.match_variable),
        selector: asStr(ex.selector),
        selector_match_operator: asStr(ex.selector_match_operator),
      };
    });
  }

  if (Array.isArray(raw.custom_rules)) {
    waf.custom_rules = (raw.custom_rules as unknown[]).map((r) =>
      parseCustomRule(r as Record<string, unknown>)
    );
  }

  return waf;
}

function parseListener(raw: Record<string, unknown>): AppGwListener {
  const listener: AppGwListener = {
    name: asStr(raw.name),
    protocol: (raw.protocol as 'Http' | 'Https') ?? 'Https',
    host_names: asStrArray(raw.host_names),
  };
  if (raw.frontend_type !== undefined)
    listener.frontend_type = raw.frontend_type as 'private' | 'public';
  if (raw.waf !== undefined) {
    const wafRaw = Array.isArray(raw.waf)
      ? (raw.waf[0] as Record<string, unknown>)
      : (raw.waf as Record<string, unknown>);
    listener.waf = parseListenerWaf(wafRaw);
  }
  return listener;
}

function parseRoutingRule(raw: Record<string, unknown>): AppGwRoutingRule {
  return {
    name: asStr(raw.name),
    http_listener_name: asStr(raw.http_listener_name),
    priority: asNum(raw.priority),
  };
}

function parseProbe(raw: Record<string, unknown>): AppGwProbe {
  const probe: AppGwProbe = {
    name: asStr(raw.name),
    protocol: (raw.protocol as 'Http' | 'Https') ?? 'Https',
    path: asStr(raw.path),
    interval: asNum(raw.interval),
    timeout: asNum(raw.timeout),
    unhealthy_threshold: asNum(raw.unhealthy_threshold),
  };
  if (raw.pick_host_name_from_backend_http_settings !== undefined)
    probe.pick_host_name_from_backend_http_settings = asBool(raw.pick_host_name_from_backend_http_settings);
  if (raw.host !== undefined) probe.host = asStr(raw.host);
  if (raw.match && typeof raw.match === 'object') {
    const matchRaw = Array.isArray(raw.match)
      ? (raw.match[0] as Record<string, unknown>)
      : (raw.match as Record<string, unknown>);
    probe.match = { status_code: asStrArray(matchRaw.status_code) };
  }
  return probe;
}

function parseRewriteRuleSet(raw: Record<string, unknown>): AppGwRewriteRuleSet {
  const rules = Array.isArray(raw.rewrite_rules) ? raw.rewrite_rules : [];
  return {
    name: asStr(raw.name),
    rewrite_rules: rules.map((r: unknown) => {
      const rule = r as Record<string, unknown>;
      const headerConfigs = Array.isArray(rule.response_header_config)
        ? rule.response_header_config.map((h: unknown): AppGwHeaderConfig => {
            const hc = h as Record<string, unknown>;
            return { header_name: asStr(hc.header_name), header_value: asStr(hc.header_value) };
          })
        : [];
      return {
        name: asStr(rule.name),
        rule_sequence: asNum(rule.rule_sequence),
        response_header_config: headerConfigs,
      };
    }),
  };
}

// ─── Main Parser ──────────────────────────────────────────────────────────────

/**
 * Parse the `appgw_configuration` block from raw tfvars HCL text.
 * Returns an empty array if the block is absent.
 */
export async function parseAppGwConfiguration(content: string): Promise<AppGwEntry[]> {
  const block = extractFirstBlock(content, 'appgw_configuration');
  if (!block) return [];

  let parsed: Record<string, unknown>;
  try {
    parsed = (await hcl2json('appgw.hcl', block)) as Record<string, unknown>;
  } catch {
    console.error('[AppGW Parser] Failed to parse appgw_configuration block');
    return [];
  }

  const config = parsed.appgw_configuration;
  if (!config || typeof config !== 'object') return [];

  const entries: AppGwEntry[] = [];

  for (const [key, rawValue] of Object.entries(config as Record<string, unknown>)) {
    if (!rawValue || typeof rawValue !== 'object') continue;
    const raw = rawValue as Record<string, unknown>;

    // listeners and request_routing_rules may be an array wrapped in another array by hcl2json
    const listenersRaw = Array.isArray(raw.listeners)
      ? (Array.isArray(raw.listeners[0]) ? raw.listeners[0] : raw.listeners)
      : [];
    const rulesRaw = Array.isArray(raw.request_routing_rules)
      ? (Array.isArray(raw.request_routing_rules[0]) ? raw.request_routing_rules[0] : raw.request_routing_rules)
      : [];

    const poolRaw = Array.isArray(raw.backend_address_pool)
      ? (raw.backend_address_pool[0] as Record<string, unknown>)
      : (raw.backend_address_pool as Record<string, unknown>);
    const settingsRaw = Array.isArray(raw.backend_http_settings)
      ? (raw.backend_http_settings[0] as Record<string, unknown>)
      : (raw.backend_http_settings as Record<string, unknown>);

    const entry: AppGwEntry = {
      key,
      backend_address_pool: parseBackendPool(poolRaw ?? {}),
      backend_http_settings: parseHttpSettings(settingsRaw ?? {}),
      listeners: (listenersRaw as unknown[]).map((l) => parseListener(l as Record<string, unknown>)),
      request_routing_rules: (rulesRaw as unknown[]).map((r) => parseRoutingRule(r as Record<string, unknown>)),
    };

    if (raw.probe) {
      const probeRaw = Array.isArray(raw.probe)
        ? (raw.probe[0] as Record<string, unknown>)
        : (raw.probe as Record<string, unknown>);
      entry.probe = parseProbe(probeRaw);
    }

    if (raw.rewrite_rule_set) {
      const rwRaw = Array.isArray(raw.rewrite_rule_set)
        ? (raw.rewrite_rule_set[0] as Record<string, unknown>)
        : (raw.rewrite_rule_set as Record<string, unknown>);
      entry.rewrite_rule_set = parseRewriteRuleSet(rwRaw);
    }

    entries.push(entry);
  }

  return entries;
}
