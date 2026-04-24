import type { EnvironmentKey } from './firewall.js';

export type SettingType = 'string' | 'number' | 'boolean' | 'string_list' | 'string_map';

export type SettingValue = string | number | boolean | string[] | Record<string, string>;

export interface GeneralSetting {
  key: string;
  value: SettingValue;
  type: SettingType;
}

export interface GeneralSettingsState {
  environmentKey: EnvironmentKey;
  settings: GeneralSetting[];
  etag: string;
  lastModified?: string;
  lastModifiedBy?: string;
}

export interface SaveSettingsPayload {
  settings: GeneralSetting[];
}
