import { apiClient } from './client';
import type { AppGwEntry, AppGwState, EnvironmentKey } from '../types/appgw';

export async function fetchAppGw(envKey: EnvironmentKey): Promise<AppGwState> {
  const { data } = await apiClient.get<AppGwState>(`/api/appgw/${envKey}`);
  return data;
}

export async function createEntry(
  envKey: EnvironmentKey,
  entry: AppGwEntry
): Promise<AppGwState> {
  const { data } = await apiClient.post<AppGwState>(`/api/appgw/${envKey}/entry`, entry);
  return data;
}

export async function updateEntry(
  envKey: EnvironmentKey,
  entryKey: string,
  entry: Omit<AppGwEntry, 'key'>
): Promise<AppGwState> {
  const { data } = await apiClient.put<AppGwState>(
    `/api/appgw/${envKey}/entry/${encodeURIComponent(entryKey)}`,
    entry
  );
  return data;
}

export async function deleteEntry(
  envKey: EnvironmentKey,
  entryKey: string
): Promise<AppGwState> {
  const { data } = await apiClient.delete<AppGwState>(
    `/api/appgw/${envKey}/entry/${encodeURIComponent(entryKey)}`
  );
  return data;
}
