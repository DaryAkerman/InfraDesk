import { apiClient } from './client';
import type { EnvironmentKey } from '../types/firewall';
import type { WafPolicyState, WafPolicyConfig } from '../types/wafPolicy';

export async function fetchWafPolicy(envKey: EnvironmentKey): Promise<WafPolicyState> {
  const { data } = await apiClient.get<WafPolicyState>(`/api/waf-policy/${envKey}`);
  return data;
}

export async function saveWafPolicy(
  envKey: EnvironmentKey,
  config: WafPolicyConfig
): Promise<WafPolicyState> {
  const { data } = await apiClient.put<WafPolicyState>(`/api/waf-policy/${envKey}`, { config });
  return data;
}
