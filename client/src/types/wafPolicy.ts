import type { EnvironmentKey } from './firewall';

// ─── Policy Settings ───────────────────────────────────────────────────────────

export interface WafPolicySettings {
  enabled: boolean;
  mode: 'Prevention' | 'Detection';
  request_body_check: boolean;
  file_upload_limit_in_mb: number;
  max_request_body_size_in_kb: number;
}

// ─── Custom Rules ─────────────────────────────────────────────────────────────

export interface WafMatchVariable {
  variable_name: string;
  selector?: string;
}

export interface WafMatchCondition {
  operator: string;
  match_values: string[];
  match_variables: WafMatchVariable[];
  negation_condition?: boolean;
  transforms?: string[];
}

export interface WafCustomRule {
  name: string;
  priority: number;
  rule_type: string;
  action: 'Block' | 'Allow' | 'Log';
  match_conditions: WafMatchCondition[];
}

// ─── Managed Rules ────────────────────────────────────────────────────────────

export interface WafExcludedRuleGroup {
  rule_group_name: string;
  excluded_rules?: string[];
}

export interface WafExcludedRuleSet {
  type: string;
  version: string;
  rule_groups?: WafExcludedRuleGroup[];
}

export interface WafExclusion {
  match_variable: string;
  selector: string;
  selector_match_operator: string;
  excluded_rule_set?: WafExcludedRuleSet;
}

export interface WafRuleOverride {
  id: string;
  enabled: boolean;
  action: 'Log' | 'Block' | 'Allow' | 'AnomalyScoring';
}

export interface WafRuleGroupOverride {
  rule_group_name: string;
  rules?: WafRuleOverride[];
}

export interface WafRuleSet {
  type: string;
  version: string;
  rule_group_overrides?: WafRuleGroupOverride[];
}

export interface WafManagedRules {
  exclusions?: WafExclusion[];
  rule_sets?: WafRuleSet[];
}

// ─── Top-Level Config ─────────────────────────────────────────────────────────

export interface WafPolicyConfig {
  policy_settings: WafPolicySettings;
  custom_rules?: WafCustomRule[];
  managed_rules?: WafManagedRules;
}

// ─── State ────────────────────────────────────────────────────────────────────

export interface WafPolicyState {
  environmentKey: EnvironmentKey;
  config: WafPolicyConfig;
  etag: string;
  lastModified?: string;
  lastModifiedBy?: string;
}
