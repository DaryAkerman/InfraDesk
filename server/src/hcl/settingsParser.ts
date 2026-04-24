import { parse as hcl2json } from '@cdktf/hcl2json';
import type { GeneralSetting, SettingType, SettingValue } from '../types/settings.js';

// ─── Blocks stripped before HCL parsing (map/object blocks) ──────────────────

const STRIP_MAP_BLOCKS = new Set([
  'rule_collection_group_config',
  'rule_collection_groups',
  'ip_group_map',
  'appgw_configuration',
  'waf_policy_config',
  'firewalls',
]);

// ─── Individual scalar/string keys to exclude after parsing ──────────────────

const EXCLUDED_KEYS = new Set([
  'waf_policy_name',
]);

// ─── Block extraction helpers ─────────────────────────────────────────────────

function findMatchingClose(content: string, startIndex: number, open: string, close: string): number {
  let depth = 0;
  let inString = false;
  let escape = false;

  for (let i = startIndex; i < content.length; i++) {
    const ch = content[i];
    if (escape) { escape = false; continue; }
    if (ch === '\\' && inString) { escape = true; continue; }
    if (ch === '"') { inString = !inString; continue; }
    if (inString) continue;
    if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) return i + 1;
    }
  }
  return content.length;
}

function stripTopLevelVar(content: string, varName: string): string {
  // Matches: varName = { or varName = [
  const regex = new RegExp(`^${varName}\\s*=\\s*([\\[{])`, 'm');
  const match = regex.exec(content);
  if (!match) return content;

  const opener = match[1] as '{' | '[';
  const closer = opener === '{' ? '}' : ']';
  const openerIndex = match.index + match[0].length - 1;
  const blockEnd = findMatchingClose(content, openerIndex, opener, closer);
  const endWithNewline = content[blockEnd] === '\n' ? blockEnd + 1 : blockEnd;
  return content.slice(0, match.index) + content.slice(endWithNewline);
}

// ─── Type inference ───────────────────────────────────────────────────────────

function inferType(value: unknown): SettingType {
  if (Array.isArray(value)) return 'string_list';
  if (value !== null && typeof value === 'object') return 'string_map';
  if (typeof value === 'boolean') return 'boolean';
  if (typeof value === 'number') return 'number';
  return 'string';
}

function coerceValue(value: unknown, type: SettingType): SettingValue {
  if (type === 'string_list') {
    if (Array.isArray(value)) return value.map(String);
    return [];
  }
  if (type === 'string_map') {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const result: Record<string, string> = {};
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        result[k] = String(v ?? '');
      }
      return result;
    }
    return {};
  }
  if (type === 'boolean') return value === true || value === 'true';
  if (type === 'number') return Number(value ?? 0);
  return String(value ?? '');
}

// Returns false for complex structures that shouldn't appear as editable settings.
function isShallowValue(value: unknown, type: SettingType): boolean {
  if (type === 'string_list') {
    // Reject lists of objects (e.g. dns_records)
    return Array.isArray(value) && value.every((v) => typeof v !== 'object' || v === null);
  }
  if (type === 'string_map') {
    // Reject maps whose values are nested objects (e.g. firewalls)
    return (
      value !== null &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      Object.values(value as Record<string, unknown>).every(
        (v) => typeof v !== 'object' || v === null,
      )
    );
  }
  return true;
}

// ─── Main parser ──────────────────────────────────────────────────────────────

/**
 * Parse editable top-level scalar/shallow variables from the tfvars file.
 * Strips known complex blocks (firewall rules, ip groups, appgw, firewalls config,
 * dns_records, waf policy) before parsing, then filters out any remaining deep
 * structures so only simple, user-editable settings are returned.
 */
export async function parseGeneralSettings(content: string): Promise<GeneralSetting[]> {
  let stripped = content;

  // Strip all known complex map/array blocks
  for (const block of STRIP_MAP_BLOCKS) {
    stripped = stripTopLevelVar(stripped, block);
  }
  // dns_records is an array block — strip it explicitly
  stripped = stripTopLevelVar(stripped, 'dns_records');

  stripped = stripped.trim();
  if (!stripped) return [];

  let parsed: Record<string, unknown>;
  try {
    parsed = (await hcl2json('settings.hcl', stripped)) as Record<string, unknown>;
  } catch {
    return [];
  }

  const settings: GeneralSetting[] = [];

  for (const [key, value] of Object.entries(parsed)) {
    if (STRIP_MAP_BLOCKS.has(key)) continue;
    if (EXCLUDED_KEYS.has(key)) continue;

    const type = inferType(value);

    // Skip anything whose value is deeply nested (not directly editable)
    if (!isShallowValue(value, type)) continue;

    settings.push({ key, value: coerceValue(value, type), type });
  }

  return settings;
}
