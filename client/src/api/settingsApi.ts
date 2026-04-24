import { apiClient } from './client';
import type { EnvironmentKey } from '../types/firewall';
import type { GeneralSettingsState, GeneralSetting } from '../types/settings';

export async function fetchSettings(envKey: EnvironmentKey): Promise<GeneralSettingsState> {
  const { data } = await apiClient.get<GeneralSettingsState>(`/api/settings/${envKey}`);
  return data;
}

export async function saveSettings(
  envKey: EnvironmentKey,
  settings: GeneralSetting[]
): Promise<GeneralSettingsState> {
  const { data } = await apiClient.put<GeneralSettingsState>(`/api/settings/${envKey}`, { settings });
  return data;
}
