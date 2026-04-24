import type { WafCustomRule } from './wafPolicy';

export type EnvironmentKey = 'dev' | 'pp-prd' | 'pp-prd-safe';

export interface AppGwBackendPool {
  name: string;
  fqdns?: string[];
  ip_addresses?: string[];
}

export interface AppGwHttpSettings {
  name: string;
  protocol: 'Http' | 'Https';
  port: number;
  host_name?: string;
  pick_host_name_from_backend_address?: boolean;
  path?: string;
}

export interface AppGwListenerWafExclusion {
  match_variable: string;
  selector: string;
  selector_match_operator: string;
}

export interface AppGwListenerWaf {
  mode?: string;
  owasp_version?: string;
  disabled_rules?: Record<string, number[]>;
  exclusions?: AppGwListenerWafExclusion[];
  custom_rules?: WafCustomRule[];
}

export interface AppGwListener {
  name: string;
  protocol: 'Http' | 'Https';
  host_names: string[];
  frontend_type?: 'private' | 'public';
  waf?: AppGwListenerWaf;
}

export interface AppGwRoutingRule {
  name: string;
  http_listener_name: string;
  priority: number;
}

export interface AppGwProbeMatch {
  status_code: string[];
}

export interface AppGwProbe {
  name: string;
  protocol: 'Http' | 'Https';
  path: string;
  interval: number;
  timeout: number;
  unhealthy_threshold: number;
  pick_host_name_from_backend_http_settings?: boolean;
  host?: string;
  match?: AppGwProbeMatch;
}

export interface AppGwHeaderConfig {
  header_name: string;
  header_value: string;
}

export interface AppGwRewriteRule {
  name: string;
  rule_sequence: number;
  response_header_config: AppGwHeaderConfig[];
}

export interface AppGwRewriteRuleSet {
  name: string;
  rewrite_rules: AppGwRewriteRule[];
}

export interface AppGwEntry {
  key: string;
  backend_address_pool: AppGwBackendPool;
  backend_http_settings: AppGwHttpSettings;
  listeners: AppGwListener[];
  request_routing_rules: AppGwRoutingRule[];
  probe?: AppGwProbe;
  rewrite_rule_set?: AppGwRewriteRuleSet;
}

export interface AppGwState {
  environmentKey: EnvironmentKey;
  entries: AppGwEntry[];
  etag: string;
  lastModified?: string;
  lastModifiedBy?: string;
}
