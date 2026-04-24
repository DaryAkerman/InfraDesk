import type { EnvironmentKey } from './firewall.js';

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
  variable_name: string; // RemoteAddr, RequestUri, RequestHeaders, RequestCookieNames, RequestArgNames
  selector?: string;     // required for RequestHeaders, RequestCookieNames, RequestArgNames
}

export interface WafMatchCondition {
  operator: string;              // IPMatch, BeginsWith, Contains, GeoMatch, Equals, EndsWith, etc.
  match_values: string[];
  match_variables: WafMatchVariable[];
  negation_condition?: boolean;
  transforms?: string[];
}

export interface WafCustomRule {
  name: string;
  priority: number;
  rule_type: string;             // "MatchRule"
  action: 'Block' | 'Allow' | 'Log';
  match_conditions: WafMatchCondition[];
}

// ─── Managed Rules ────────────────────────────────────────────────────────────

export interface WafExcludedRuleGroup {
  rule_group_name: string;
  excluded_rules?: string[];    // rule IDs, e.g. "942430"
}

export interface WafExcludedRuleSet {
  type: string;                  // "OWASP"
  version: string;               // "3.2"
  rule_groups?: WafExcludedRuleGroup[];
}

export interface WafExclusion {
  match_variable: string;        // RequestHeaderNames, RequestCookieNames, RequestArgNames
  selector: string;
  selector_match_operator: string; // Equals, EndsWith, Contains, StartsWith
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
  type: string;                  // "OWASP"
  version: string;               // "3.2"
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

// ─── API Payload ──────────────────────────────────────────────────────────────

export interface SaveWafPolicyPayload {
  config: WafPolicyConfig;
}
