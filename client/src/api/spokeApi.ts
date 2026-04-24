import { apiClient } from './client';
import type { EnvironmentKey } from '../types/firewall';

export interface SpokeRunPayload {
  workspace: string;
  subscription_id: string;
  address_space: string;
  fw_address: string;
  env: string;
}

export interface SpokeRunResult {
  buildId: number;
  buildUrl: string;
}

export interface SpokePipelineStatus {
  isRunning: boolean;
  buildId?: number;
  buildUrl?: string;
}

export async function getSpokeStatus(envKey: EnvironmentKey): Promise<SpokePipelineStatus> {
  const { data } = await apiClient.get<SpokePipelineStatus>(`/api/spoke/${envKey}/status`);
  return data;
}

export async function runSpoke(envKey: EnvironmentKey, payload: SpokeRunPayload): Promise<SpokeRunResult> {
  const { data } = await apiClient.post<SpokeRunResult>(`/api/spoke/${envKey}/run`, payload);
  return data;
}
