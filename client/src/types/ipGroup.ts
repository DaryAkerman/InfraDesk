export type EnvironmentKey = 'dev' | 'pp-prd' | 'pp-prd-safe';

export interface IpGroup {
  name: string;
  addresses: string[];
}

export interface IpGroupState {
  environmentKey: EnvironmentKey;
  groups: IpGroup[];
  etag: string;
  lastModified: string;
  lastModifiedBy?: string;
}
