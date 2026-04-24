import { serializeAppGwConfiguration } from './appgwSerializer.js';
import type { AppGwEntry } from '../types/appgw.js';

const APPGW_BLOCK_REGEX = /^appgw_configuration\s*=\s*\{/m;

function findBlockEnd(content: string, startIndex: number): number {
  let depth = 0;
  let inString = false;
  let escape = false;

  for (let i = startIndex; i < content.length; i++) {
    const ch = content[i];
    if (escape) { escape = false; continue; }
    if (ch === '\\' && inString) { escape = true; continue; }
    if (ch === '"') { inString = !inString; continue; }
    if (inString) continue;
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return i + 1;
    }
  }
  return content.length;
}

/**
 * Replace the `appgw_configuration = { ... }` block in the original tfvars
 * file content with a freshly serialized version, leaving all other variables
 * untouched.
 *
 * If no `appgw_configuration` block is found, the new block is appended at
 * the end of the file.
 */
export function applyAppGwUpdate(
  originalContent: string,
  entries: AppGwEntry[]
): string {
  const newBlock = serializeAppGwConfiguration(entries);

  const match = APPGW_BLOCK_REGEX.exec(originalContent);

  if (!match) {
    // No existing block — append
    const separator = originalContent.endsWith('\n') ? '\n' : '\n\n';
    return originalContent + separator + newBlock + '\n';
  }

  const assignmentStart = match.index;
  const braceIndex = originalContent.indexOf('{', assignmentStart);
  const blockEnd = findBlockEnd(originalContent, braceIndex);

  const before = originalContent.slice(0, assignmentStart);
  const after = originalContent.slice(blockEnd);

  return before + newBlock + after;
}
