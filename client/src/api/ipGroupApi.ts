import { apiClient } from './client';
import type { IpGroup, IpGroupState, EnvironmentKey } from '../types/ipGroup';

export async function fetchIpGroups(envKey: EnvironmentKey): Promise<IpGroupState> {
  const { data } = await apiClient.get<IpGroupState>(`/api/ipgroups/${envKey}`);
  return data;
}

export async function createIpGroup(
  envKey: EnvironmentKey,
  group: IpGroup
): Promise<IpGroupState> {
  const { data } = await apiClient.post<IpGroupState>(`/api/ipgroups/${envKey}/group`, group);
  return data;
}

export async function updateIpGroup(
  envKey: EnvironmentKey,
  groupName: string,
  addresses: string[]
): Promise<IpGroupState> {
  const { data } = await apiClient.put<IpGroupState>(
    `/api/ipgroups/${envKey}/group/${encodeURIComponent(groupName)}`,
    { addresses }
  );
  return data;
}

export async function deleteIpGroup(
  envKey: EnvironmentKey,
  groupName: string
): Promise<IpGroupState> {
  const { data } = await apiClient.delete<IpGroupState>(
    `/api/ipgroups/${envKey}/group/${encodeURIComponent(groupName)}`
  );
  return data;
}
