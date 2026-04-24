import { parse as hcl2json } from '@cdktf/hcl2json';
import type {
  WafPolicyConfig,
  WafPolicySettings,
  WafCustomRule,
  WafMatchCondition,
  WafMatchVariable,
  WafManagedRules,
  WafExclusion,
  WafExcludedRuleSet,
  WafExcludedRuleGroup,
  WafRuleSet,
  WafRuleGroupOverride,
  WafRuleOverride,
} from '../types/wafPolicy.js';

// ─── Block Extraction ─────────────────────────────────────────────────────────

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

function extractWafPolicyBlock(content: string): string | null {
  const regex = /^waf_policy_config\s*=\s*\{/m;
  const match = regex.exec(content);
  if (!match) return null;
  const braceIndex = content.indexOf('{', match.index);
  const blockEnd = findBlockEnd(content, braceIndex);
  return `waf_policy_config = ${content.slice(braceIndex, blockEnd)}`;
}

// ─── Primitive Coercers ───────────────────────────────────────────────────────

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

function unwrapArray<T>(v: unknown): T[] {
  if (!Array.isArray(v)) return [];
  // hcl2json sometimes wraps arrays of blocks in an extra array
  if (v.length === 1 && Array.isArray(v[0])) return v[0] as T[];
  return v as T[];
}

function unwrapObj(v: unknown): Record<string, unknown> {
  if (!v || typeof v !== 'object') return {};
  if (Array.isArray(v)) return (v[0] as Record<string, unknown>) ?? {};
  return v as Record<string, unknown>;
}

// ─── Sub-Parsers ──────────────────────────────────────────────────────────────

function parsePolicySettings(raw: Record<string, unknown>): WafPolicySettings {
  return {
    enabled: asBool(raw.enabled),
    mode: (asStr(raw.mode) || 'Prevention') as 'Prevention' | 'Detection',
    request_body_check: asBool(raw.request_body_check),
    file_upload_limit_in_mb: asNum(raw.file_upload_limit_in_mb),
    max_request_body_size_in_kb: asNum(raw.max_request_body_size_in_kb),
  };
}

function parseMatchVariable(raw: Record<string, unknown>): WafMatchVariable {
  const mv: WafMatchVariable = { variable_name: asStr(raw.variable_name) };
  if (raw.selector !== undefined && raw.selector !== null && asStr(raw.selector) !== '') {
    mv.selector = asStr(raw.selector);
  }
  return mv;
}

function parseMatchCondition(raw: Record<string, unknown>): WafMatchCondition {
  const matchVariables = unwrapArray<Record<string, unknown>>(raw.match_variables)
    .map((mv) => parseMatchVariable(mv as Record<string, unknown>));

  const cond: WafMatchCondition = {
    operator: asStr(raw.operator),
    match_values: asStrArray(raw.match_values),
    match_variables: matchVariables,
  };

  if (raw.negation_condition !== undefined) {
    cond.negation_condition = asBool(raw.negation_condition);
  }

  if (Array.isArray(raw.transforms)) {
    cond.transforms = (raw.transforms as unknown[]).map(String);
  }

  return cond;
}

export function parseCustomRule(raw: Record<string, unknown>): WafCustomRule {
  const conditions = unwrapArray<Record<string, unknown>>(raw.match_conditions)
    .map((c) => parseMatchCondition(c as Record<string, unknown>));

  return {
    name: asStr(raw.name),
    priority: asNum(raw.priority),
    rule_type: asStr(raw.rule_type) || 'MatchRule',
    action: (asStr(raw.action) || 'Block') as 'Block' | 'Allow' | 'Log',
    match_conditions: conditions,
  };
}

function parseExcludedRuleGroup(raw: Record<string, unknown>): WafExcludedRuleGroup {
  const group: WafExcludedRuleGroup = {
    rule_group_name: asStr(raw.rule_group_name),
  };
  if (Array.isArray(raw.excluded_rules)) {
    group.excluded_rules = raw.excluded_rules.map(String);
  }
  return group;
}

function parseExcludedRuleSet(raw: Record<string, unknown>): WafExcludedRuleSet {
  const rs: WafExcludedRuleSet = {
    type: asStr(raw.type) || 'OWASP',
    version: asStr(raw.version) || '3.2',
  };
  if (Array.isArray(raw.rule_groups)) {
    rs.rule_groups = unwrapArray<Record<string, unknown>>(raw.rule_groups)
      .map((g) => parseExcludedRuleGroup(g as Record<string, unknown>));
  }
  return rs;
}

function parseExclusion(raw: Record<string, unknown>): WafExclusion {
  const excl: WafExclusion = {
    match_variable: asStr(raw.match_variable),
    selector: asStr(raw.selector),
    selector_match_operator: asStr(raw.selector_match_operator),
  };
  if (raw.excluded_rule_set) {
    excl.excluded_rule_set = parseExcludedRuleSet(unwrapObj(raw.excluded_rule_set));
  }
  return excl;
}

function parseRuleOverride(raw: Record<string, unknown>): WafRuleOverride {
  return {
    id: asStr(raw.id),
    enabled: asBool(raw.enabled),
    action: (asStr(raw.action) || 'Log') as 'Log' | 'Block' | 'Allow' | 'AnomalyScoring',
  };
}

function parseRuleGroupOverride(raw: Record<string, unknown>): WafRuleGroupOverride {
  const override: WafRuleGroupOverride = {
    rule_group_name: asStr(raw.rule_group_name),
  };
  if (Array.isArray(raw.rules)) {
    override.rules = unwrapArray<Record<string, unknown>>(raw.rules)
      .map((r) => parseRuleOverride(r as Record<string, unknown>));
  }
  return override;
}

function parseRuleSet(raw: Record<string, unknown>): WafRuleSet {
  const rs: WafRuleSet = {
    type: asStr(raw.type) || 'OWASP',
    version: asStr(raw.version) || '3.2',
  };
  if (Array.isArray(raw.rule_group_overrides)) {
    rs.rule_group_overrides = unwrapArray<Record<string, unknown>>(raw.rule_group_overrides)
      .map((g) => parseRuleGroupOverride(g as Record<string, unknown>));
  }
  return rs;
}

function parseManagedRules(raw: Record<string, unknown>): WafManagedRules {
  const managed: WafManagedRules = {};
  if (Array.isArray(raw.exclusions)) {
    managed.exclusions = unwrapArray<Record<string, unknown>>(raw.exclusions)
      .map((e) => parseExclusion(e as Record<string, unknown>));
  }
  if (Array.isArray(raw.rule_sets)) {
    managed.rule_sets = unwrapArray<Record<string, unknown>>(raw.rule_sets)
      .map((r) => parseRuleSet(r as Record<string, unknown>));
  }
  return managed;
}

// ─── Main Parser ──────────────────────────────────────────────────────────────

const DEFAULT_CONFIG: WafPolicyConfig = {
  policy_settings: {
    enabled: true,
    mode: 'Prevention',
    request_body_check: true,
    file_upload_limit_in_mb: 100,
    max_request_body_size_in_kb: 128,
  },
  custom_rules: [],
  managed_rules: { exclusions: [], rule_sets: [] },
};

/**
 * Parse the `waf_policy_config` block from raw tfvars HCL text.
 * Returns a default config if the block is absent or fails to parse.
 */
export async function parseWafPolicyConfig(content: string): Promise<WafPolicyConfig> {
  const block = extractWafPolicyBlock(content);
  if (!block) return DEFAULT_CONFIG;

  let parsed: Record<string, unknown>;
  try {
    parsed = (await hcl2json('waf.hcl', block)) as Record<string, unknown>;
  } catch {
    console.error('[WAF Parser] Failed to parse waf_policy_config block');
    return DEFAULT_CONFIG;
  }

  const raw = parsed.waf_policy_config;
  if (!raw || typeof raw !== 'object') return DEFAULT_CONFIG;

  const cfg = unwrapObj(raw);

  const config: WafPolicyConfig = {
    policy_settings: parsePolicySettings(unwrapObj(cfg.policy_settings)),
  };

  if (Array.isArray(cfg.custom_rules)) {
    config.custom_rules = unwrapArray<Record<string, unknown>>(cfg.custom_rules)
      .map((r) => parseCustomRule(r as Record<string, unknown>));
  } else {
    config.custom_rules = [];
  }

  if (cfg.managed_rules) {
    config.managed_rules = parseManagedRules(unwrapObj(cfg.managed_rules));
  } else {
    config.managed_rules = { exclusions: [], rule_sets: [] };
  }

  return config;
}
