import type {
  WafPolicyConfig,
  WafPolicySettings,
  WafCustomRule,
  WafMatchCondition,
  WafMatchVariable,
  WafManagedRules,
  WafExclusion,
  WafExcludedRuleSet,
  WafRuleSet,
  WafRuleGroupOverride,
} from '../types/wafPolicy.js';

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

// ─── Sub-Serializers ──────────────────────────────────────────────────────────

function serializePolicySettings(ps: WafPolicySettings, level: number): string {
  const lines: string[] = [];
  lines.push(`${ind(level)}policy_settings = {`);
  lines.push(`${ind(level + 1)}enabled                     = ${ps.enabled}`);
  lines.push(`${ind(level + 1)}mode                        = ${str(ps.mode)}`);
  lines.push(`${ind(level + 1)}request_body_check          = ${ps.request_body_check}`);
  lines.push(`${ind(level + 1)}file_upload_limit_in_mb     = ${ps.file_upload_limit_in_mb}`);
  lines.push(`${ind(level + 1)}max_request_body_size_in_kb = ${ps.max_request_body_size_in_kb}`);
  lines.push(`${ind(level)}}`);
  return lines.join('\n');
}

function serializeMatchVariable(mv: WafMatchVariable, level: number): string {
  const lines: string[] = [];
  lines.push(`${ind(level)}{`);
  lines.push(`${ind(level + 1)}variable_name = ${str(mv.variable_name)}`);
  if (mv.selector !== undefined && mv.selector !== '') {
    lines.push(`${ind(level + 1)}selector      = ${str(mv.selector)}`);
  }
  lines.push(`${ind(level)}}`);
  return lines.join('\n');
}

function serializeMatchCondition(cond: WafMatchCondition, level: number): string {
  const lines: string[] = [];
  lines.push(`${ind(level)}{`);
  lines.push(`${ind(level + 1)}operator         = ${str(cond.operator)}`);
  lines.push(`${ind(level + 1)}match_values     = ${strArray(cond.match_values, level + 1)}`);

  // match_variables array
  lines.push(`${ind(level + 1)}match_variables  = [`);
  for (let i = 0; i < cond.match_variables.length; i++) {
    const mv = serializeMatchVariable(cond.match_variables[i], level + 2);
    lines.push(i < cond.match_variables.length - 1 ? mv + ',' : mv);
  }
  lines.push(`${ind(level + 1)}]`);

  if (cond.negation_condition !== undefined) {
    lines.push(`${ind(level + 1)}negation_condition = ${cond.negation_condition}`);
  }
  if (cond.transforms && cond.transforms.length > 0) {
    lines.push(`${ind(level + 1)}transforms       = ${strArray(cond.transforms, level + 1)}`);
  }
  lines.push(`${ind(level)}}`);
  return lines.join('\n');
}

export function serializeCustomRule(rule: WafCustomRule, level: number): string {
  const lines: string[] = [];
  lines.push(`${ind(level)}{`);
  lines.push(`${ind(level + 1)}name      = ${str(rule.name)}`);
  lines.push(`${ind(level + 1)}priority  = ${rule.priority}`);
  lines.push(`${ind(level + 1)}rule_type = ${str(rule.rule_type)}`);
  lines.push(`${ind(level + 1)}action    = ${str(rule.action)}`);

  lines.push(`${ind(level + 1)}match_conditions = [`);
  for (let i = 0; i < rule.match_conditions.length; i++) {
    const serialized = serializeMatchCondition(rule.match_conditions[i], level + 2);
    lines.push(i < rule.match_conditions.length - 1 ? serialized + ',' : serialized);
  }
  lines.push(`${ind(level + 1)}]`);

  lines.push(`${ind(level)}}`);
  return lines.join('\n');
}

export function serializeCustomRules(rules: WafCustomRule[], level: number): string {
  const lines: string[] = [];
  lines.push(`${ind(level)}custom_rules = [`);
  for (let i = 0; i < rules.length; i++) {
    const serialized = serializeCustomRule(rules[i], level + 1);
    lines.push(i < rules.length - 1 ? serialized + ',' : serialized);
  }
  lines.push(`${ind(level)}]`);
  return lines.join('\n');
}

function serializeExcludedRuleSet(rs: WafExcludedRuleSet, level: number): string {
  const lines: string[] = [];
  lines.push(`${ind(level)}excluded_rule_set = {`);
  lines.push(`${ind(level + 1)}type    = ${str(rs.type)}`);
  lines.push(`${ind(level + 1)}version = ${str(rs.version)}`);

  if (rs.rule_groups && rs.rule_groups.length > 0) {
    lines.push(`${ind(level + 1)}rule_groups = [`);
    for (let i = 0; i < rs.rule_groups.length; i++) {
      const g = rs.rule_groups[i];
      const glines: string[] = [];
      glines.push(`${ind(level + 2)}{`);
      glines.push(`${ind(level + 3)}rule_group_name = ${str(g.rule_group_name)}`);
      if (g.excluded_rules && g.excluded_rules.length > 0) {
        glines.push(`${ind(level + 3)}excluded_rules  = ${strArray(g.excluded_rules, level + 3)}`);
      }
      glines.push(`${ind(level + 2)}}`);
      const block = glines.join('\n');
      lines.push(i < rs.rule_groups.length - 1 ? block + ',' : block);
    }
    lines.push(`${ind(level + 1)}]`);
  }

  lines.push(`${ind(level)}}`);
  return lines.join('\n');
}

function serializeExclusion(excl: WafExclusion, level: number): string {
  const lines: string[] = [];
  lines.push(`${ind(level)}{`);
  lines.push(`${ind(level + 1)}match_variable          = ${str(excl.match_variable)}`);
  lines.push(`${ind(level + 1)}selector                = ${str(excl.selector)}`);
  lines.push(`${ind(level + 1)}selector_match_operator = ${str(excl.selector_match_operator)}`);
  if (excl.excluded_rule_set) {
    lines.push(serializeExcludedRuleSet(excl.excluded_rule_set, level + 1));
  }
  lines.push(`${ind(level)}}`);
  return lines.join('\n');
}

function serializeRuleGroupOverride(override: WafRuleGroupOverride, level: number): string {
  const lines: string[] = [];
  lines.push(`${ind(level)}{`);
  lines.push(`${ind(level + 1)}rule_group_name = ${str(override.rule_group_name)}`);

  if (override.rules && override.rules.length > 0) {
    lines.push(`${ind(level + 1)}rules = [`);
    for (let i = 0; i < override.rules.length; i++) {
      const r = override.rules[i];
      const rlines = [
        `${ind(level + 2)}{`,
        `${ind(level + 3)}id      = ${str(r.id)}`,
        `${ind(level + 3)}enabled = ${r.enabled}`,
        `${ind(level + 3)}action  = ${str(r.action)}`,
        `${ind(level + 2)}}`,
      ].join('\n');
      lines.push(i < override.rules.length - 1 ? rlines + ',' : rlines);
    }
    lines.push(`${ind(level + 1)}]`);
  }

  lines.push(`${ind(level)}}`);
  return lines.join('\n');
}

function serializeRuleSet(rs: WafRuleSet, level: number): string {
  const lines: string[] = [];
  lines.push(`${ind(level)}{`);
  lines.push(`${ind(level + 1)}type    = ${str(rs.type)}`);
  lines.push(`${ind(level + 1)}version = ${str(rs.version)}`);

  if (rs.rule_group_overrides && rs.rule_group_overrides.length > 0) {
    lines.push(`${ind(level + 1)}rule_group_overrides = [`);
    for (let i = 0; i < rs.rule_group_overrides.length; i++) {
      const serialized = serializeRuleGroupOverride(rs.rule_group_overrides[i], level + 2);
      lines.push(i < rs.rule_group_overrides.length - 1 ? serialized + ',' : serialized);
    }
    lines.push(`${ind(level + 1)}]`);
  }

  lines.push(`${ind(level)}}`);
  return lines.join('\n');
}

function serializeManagedRules(managed: WafManagedRules, level: number): string {
  const lines: string[] = [];
  lines.push(`${ind(level)}managed_rules = {`);

  const exclusions = managed.exclusions ?? [];
  lines.push(`${ind(level + 1)}exclusions = [`);
  for (let i = 0; i < exclusions.length; i++) {
    const serialized = serializeExclusion(exclusions[i], level + 2);
    lines.push(i < exclusions.length - 1 ? serialized + ',' : serialized);
  }
  lines.push(`${ind(level + 1)}]`);

  const ruleSets = managed.rule_sets ?? [];
  lines.push(`${ind(level + 1)}rule_sets = [`);
  for (let i = 0; i < ruleSets.length; i++) {
    const serialized = serializeRuleSet(ruleSets[i], level + 2);
    lines.push(i < ruleSets.length - 1 ? serialized + ',' : serialized);
  }
  lines.push(`${ind(level + 1)}]`);

  lines.push(`${ind(level)}}`);
  return lines.join('\n');
}

// ─── Top-Level Serializer ─────────────────────────────────────────────────────

/**
 * Serialize the full waf_policy_config variable block to HCL text.
 */
export function serializeWafPolicyConfig(config: WafPolicyConfig): string {
  const lines: string[] = ['waf_policy_config = {'];

  lines.push(serializePolicySettings(config.policy_settings, 1));

  const customRules = config.custom_rules ?? [];
  lines.push(serializeCustomRules(customRules, 1));

  if (config.managed_rules) {
    lines.push(serializeManagedRules(config.managed_rules, 1));
  }

  lines.push('}');
  return lines.join('\n');
}
