import { serializeSetting } from './settingsSerializer.js';
import type { GeneralSetting } from '../types/settings.js';

// ─── Value end finder ─────────────────────────────────────────────────────────

/**
 * Given a position just after the `=` sign, find the end of the HCL value.
 * Handles: strings, lists ([...]), maps ({...}), and scalars (end of line).
 */
function findValueEnd(content: string, afterEquals: number): number {
  let i = afterEquals;

  // Skip leading whitespace (but not newlines for scalars)
  while (i < content.length && (content[i] === ' ' || content[i] === '\t')) i++;

  if (i >= content.length) return content.length;

  const ch = content[i];

  if (ch === '[' || ch === '{') {
    // Track depth for brackets/braces
    const open = ch;
    const close = ch === '[' ? ']' : '}';
    let depth = 0;
    let inString = false;
    let escape = false;

    for (let j = i; j < content.length; j++) {
      const c = content[j];
      if (escape) { escape = false; continue; }
      if (c === '\\' && inString) { escape = true; continue; }
      if (c === '"') { inString = !inString; continue; }
      if (inString) continue;
      if (c === open) depth++;
      else if (c === close) {
        depth--;
        if (depth === 0) return j + 1;
      }
    }
    return content.length;
  }

  if (ch === '"') {
    // String — find closing quote
    let j = i + 1;
    while (j < content.length) {
      if (content[j] === '\\') { j += 2; continue; }
      if (content[j] === '"') return j + 1;
      j++;
    }
    return content.length;
  }

  // Scalar (number, boolean, etc.) — end at newline
  const nl = content.indexOf('\n', i);
  return nl === -1 ? content.length : nl;
}

// ─── Single variable replacer ─────────────────────────────────────────────────

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Replace a single `varName = <value>` assignment in the file.
 * If the variable doesn't exist, append it at the end.
 */
function replaceVariable(content: string, setting: GeneralSetting): string {
  const newHcl = serializeSetting(setting);
  const regex = new RegExp(`^${escapeRegex(setting.key)}\\s*=`, 'm');
  const match = regex.exec(content);

  if (!match) {
    // Variable not in file — append it
    const sep = content.endsWith('\n') ? '\n' : '\n\n';
    return content + sep + newHcl + '\n';
  }

  // Find the equals sign and replace from variable name to end of value
  const equalsIdx = content.indexOf('=', match.index) + 1;
  const valueEnd = findValueEnd(content, equalsIdx);

  return content.slice(0, match.index) + newHcl + content.slice(valueEnd);
}

// ─── Main updater ─────────────────────────────────────────────────────────────

/**
 * Apply updated general settings back to the original tfvars file content.
 * Each setting is replaced in-place (or appended if new).
 * Unknown variables and complex blocks are left untouched.
 */
export function applySettingsUpdate(
  originalContent: string,
  settings: GeneralSetting[]
): string {
  let content = originalContent;
  for (const setting of settings) {
    content = replaceVariable(content, setting);
  }
  return content;
}
