import type { GeneralSetting } from '../types/settings.js';

function indent(level: number): string {
  return '  '.repeat(level);
}

function serializeString(s: string): string {
  return `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function serializeStringList(arr: string[]): string {
  if (arr.length === 0) return '[]';
  const items = arr.map((s) => `${indent(1)}${serializeString(s)}`).join(',\n');
  return `[\n${items},\n]`;
}

function serializeMapKey(k: string): string {
  return /^[a-zA-Z_][a-zA-Z0-9_-]*$/.test(k) ? k : serializeString(k);
}

function serializeStringMap(obj: Record<string, string>): string {
  const entries = Object.entries(obj);
  if (entries.length === 0) return '{}';
  const lines = entries.map(([k, v]) => `${indent(1)}${serializeMapKey(k)} = ${serializeString(v)}`).join('\n');
  return `{\n${lines}\n}`;
}

/**
 * Serialize a single GeneralSetting to HCL assignment text.
 * e.g. `private_dns_zones = [\n  "zone1",\n]`
 */
export function serializeSetting(setting: GeneralSetting): string {
  const { key, value, type } = setting;

  switch (type) {
    case 'string_list':
      return `${key} = ${serializeStringList(value as string[])}`;
    case 'string_map':
      return `${key} = ${serializeStringMap(value as Record<string, string>)}`;
    case 'boolean':
      return `${key} = ${value ? 'true' : 'false'}`;
    case 'number':
      return `${key} = ${value}`;
    default:
      return `${key} = ${serializeString(String(value))}`;
  }
}
