import { serializeIpGroupMap } from './ipGroupSerializer.js';
import type { IpGroup } from '../types/ipGroup.js';

const IP_GROUP_MAP_REGEX = /^ip_group_map\s*=\s*\{/m;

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
 * Replace the `ip_group_map = { ... }` block in the original tfvars
 * file content with a freshly serialized version, leaving all other
 * variables untouched.
 *
 * If no `ip_group_map` block is found, the new block is appended at
 * the end of the file.
 */
export function applyIpGroupUpdate(
  originalContent: string,
  groups: IpGroup[]
): string {
  const newBlock = serializeIpGroupMap(groups);

  const match = IP_GROUP_MAP_REGEX.exec(originalContent);

  if (!match) {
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
