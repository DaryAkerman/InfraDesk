// ─── Environments ────────────────────────────────────────────────────────────

export type EnvironmentKey = string;

export interface Environment {
  key: EnvironmentKey;
  label: string;
  tfvarsFile: string;
  policyId: string;
  policyName: string;
  storageAccountUrl: string;
  containerName: string;
  fwAddress?: string;
  spokeEnvOptions?: string[];
  classification?: string;
}

// ─── Rule Types ───────────────────────────────────────────────────────────────

export type RuleCollectionType =
  | 'NetworkRuleCollection'
  | 'ApplicationRuleCollection'
  | 'NatRuleCollection';

export type NetworkProtocol = 'TCP' | 'UDP' | 'ICMP' | 'Any';
export type RuleCollectionAction = 'Allow' | 'Deny';

// ─── Individual Rules ─────────────────────────────────────────────────────────

export interface NetworkRule {
  name: string;
  description?: string;
  source_addresses: string[];
  destination_ports: string[];
  protocols: NetworkProtocol[];
  source_ip_groups?: string[];
  destination_ip_groups?: string[];
  destination_addresses?: string[];
  destination_fqdns?: string[];
}

export interface ApplicationProtocol {
  type: 'Http' | 'Https' | 'Mssql';
  port: number;
}

export interface ApplicationRule {
  name: string;
  description?: string;
  source_addresses?: string[];
  source_ip_groups?: string[];
  destination_addresses?: string[];
  destination_urls?: string[];
  destination_fqdns?: string[];
  destination_fqdn_tags?: string[];
  protocols: ApplicationProtocol[];
  terminate_tls?: boolean;
  web_categories?: string[];
}

export interface DnatRule {
  name: string;
  description?: string;
  source_addresses: string[];
  destination_address: string;
  destination_port: string;
  protocols: ('TCP' | 'UDP')[];
  translated_address?: string;
  translated_fqdn?: string;
  translated_port: string;
}

export type AnyRule = NetworkRule | ApplicationRule | DnatRule;

// ─── Rule Collections ─────────────────────────────────────────────────────────

export interface RuleCollection {
  id: string;
  name: string;
  type: RuleCollectionType;
  action: RuleCollectionAction;
  rule_priority: number;
  rules: AnyRule[];
}

// ─── Rule Collection Groups ───────────────────────────────────────────────────

export interface RuleCollectionGroup {
  id: string;
  rule_collection_group_name: string;
  firewall_policy_id: string;
  priority: number;
  rule_collections: RuleCollection[];
}

// ─── Top-Level Policy State ───────────────────────────────────────────────────

export interface FirewallPolicyState {
  environmentKey: EnvironmentKey;
  policyName: string;
  etag: string;
  rcgs: RuleCollectionGroup[];
  ipGroups: Record<string, string[]>;
  lastModified: string;
  lastModifiedBy?: string;
}

// ─── API Payloads ─────────────────────────────────────────────────────────────

export interface CreateRcgPayload {
  rule_collection_group_name: string;
  priority: number;
  initial_rule_collection: Omit<RuleCollection, 'id'>;
}

export interface UpdateRcgPayload {
  rule_collection_group_name?: string;
  priority?: number;
}

export interface CreateRcPayload {
  name: string;
  type: RuleCollectionType;
  action: RuleCollectionAction;
  rule_priority: number;
}

export type UpdateRcPayload = Partial<CreateRcPayload>;

// ─── Socket.io Events ─────────────────────────────────────────────────────────

export type ChangeType =
  | 'rcg.created'
  | 'rcg.updated'
  | 'rcg.deleted'
  | 'rc.created'
  | 'rc.updated'
  | 'rc.deleted'
  | 'rule.created'
  | 'rule.updated'
  | 'rule.deleted';

export interface StateUpdateEvent {
  environmentKey: EnvironmentKey;
  state: FirewallPolicyState;
  changedBy: string;
  changeType: ChangeType;
}
