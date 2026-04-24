import { apiClient } from './client';
import type {
  Environment,
  FirewallPolicyState,
  CreateRcgPayload,
  UpdateRcgPayload,
  CreateRcPayload,
  UpdateRcPayload,
  AnyRule,
  EnvironmentKey,
} from '../types/firewall';

// ─── Environments ─────────────────────────────────────────────────────────────

export async function fetchEnvironments(): Promise<Environment[]> {
  const { data } = await apiClient.get<Environment[]>('/api/environments');
  return data;
}

// ─── Policy ───────────────────────────────────────────────────────────────────

export async function fetchPolicy(envKey: EnvironmentKey): Promise<FirewallPolicyState> {
  const { data } = await apiClient.get<FirewallPolicyState>(`/api/policy/${envKey}`);
  return data;
}

// ─── Rule Collection Groups ───────────────────────────────────────────────────

export async function createRcg(
  envKey: EnvironmentKey,
  payload: CreateRcgPayload
): Promise<FirewallPolicyState> {
  const { data } = await apiClient.post<FirewallPolicyState>(`/api/policy/${envKey}/rcg`, payload);
  return data;
}

export async function updateRcg(
  envKey: EnvironmentKey,
  rcgId: string,
  payload: UpdateRcgPayload
): Promise<FirewallPolicyState> {
  const { data } = await apiClient.put<FirewallPolicyState>(`/api/policy/${envKey}/rcg/${rcgId}`, payload);
  return data;
}

export async function deleteRcg(
  envKey: EnvironmentKey,
  rcgId: string
): Promise<FirewallPolicyState> {
  const { data } = await apiClient.delete<FirewallPolicyState>(`/api/policy/${envKey}/rcg/${rcgId}`);
  return data;
}

// ─── Rule Collections ─────────────────────────────────────────────────────────

export async function createRc(
  envKey: EnvironmentKey,
  rcgId: string,
  payload: CreateRcPayload
): Promise<FirewallPolicyState> {
  const { data } = await apiClient.post<FirewallPolicyState>(`/api/policy/${envKey}/rcg/${rcgId}/rc`, payload);
  return data;
}

export async function updateRc(
  envKey: EnvironmentKey,
  rcgId: string,
  rcId: string,
  payload: UpdateRcPayload
): Promise<FirewallPolicyState> {
  const { data } = await apiClient.put<FirewallPolicyState>(
    `/api/policy/${envKey}/rcg/${rcgId}/rc/${rcId}`,
    payload
  );
  return data;
}

export async function deleteRc(
  envKey: EnvironmentKey,
  rcgId: string,
  rcId: string
): Promise<FirewallPolicyState> {
  const { data } = await apiClient.delete<FirewallPolicyState>(
    `/api/policy/${envKey}/rcg/${rcgId}/rc/${rcId}`
  );
  return data;
}

// ─── Pipeline ─────────────────────────────────────────────────────────────────

export interface PipelineStatus {
  isRunning: boolean;
  buildId?: number;
  buildUrl?: string;
}

export interface PipelineRunResult {
  buildId: number;
  buildUrl: string;
}

export async function getPipelineStatus(envKey: EnvironmentKey): Promise<PipelineStatus> {
  const { data } = await apiClient.get<PipelineStatus>(`/api/pipeline/${envKey}/status`);
  return data;
}

export async function runPipeline(envKey: EnvironmentKey): Promise<PipelineRunResult> {
  const { data } = await apiClient.post<PipelineRunResult>(`/api/pipeline/${envKey}/run`);
  return data;
}

// ─── Rules ────────────────────────────────────────────────────────────────────

export async function createRule(
  envKey: EnvironmentKey,
  rcgId: string,
  rcId: string,
  rule: AnyRule
): Promise<FirewallPolicyState> {
  const { data } = await apiClient.post<FirewallPolicyState>(
    `/api/policy/${envKey}/rcg/${rcgId}/rc/${rcId}/rule`,
    rule
  );
  return data;
}

export async function updateRule(
  envKey: EnvironmentKey,
  rcgId: string,
  rcId: string,
  ruleName: string,
  rule: AnyRule
): Promise<FirewallPolicyState> {
  const { data } = await apiClient.put<FirewallPolicyState>(
    `/api/policy/${envKey}/rcg/${rcgId}/rc/${rcId}/rule/${encodeURIComponent(ruleName)}`,
    rule
  );
  return data;
}

export async function deleteRule(
  envKey: EnvironmentKey,
  rcgId: string,
  rcId: string,
  ruleName: string
): Promise<FirewallPolicyState> {
  const { data } = await apiClient.delete<FirewallPolicyState>(
    `/api/policy/${envKey}/rcg/${rcgId}/rc/${rcId}/rule/${encodeURIComponent(ruleName)}`
  );
  return data;
}
