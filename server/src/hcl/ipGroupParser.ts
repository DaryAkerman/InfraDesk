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
 * Parse ip_group_map from raw HCL tfvars content.
 * Format: ip_group_map = { "key" = ["addr1", "addr2"] ... }
 */
export function parseIpGroupMap(content: string): IpGroup[] {
  const match = IP_GROUP_MAP_REGEX.exec(content);
  if (!match) return [];

  const braceIndex = content.indexOf('{', match.index);
  const blockEnd = findBlockEnd(content, braceIndex);
  // Extract inner content (between outermost braces, exclusive)
  const inner = content.slice(braceIndex + 1, blockEnd - 1);

  const groups: IpGroup[] = [];

  // Match each line: "name" = ["addr1", "addr2"]
  const lineRegex = /"([^"]+)"\s*=\s*\[([^\]]*)\]/g;
  let lineMatch: RegExpExecArray | null;

  while ((lineMatch = lineRegex.exec(inner)) !== null) {
    const name = lineMatch[1];
    const addressesRaw = lineMatch[2];

    // Parse addresses: split by comma, strip quotes and whitespace
    const addresses = addressesRaw
      .split(',')
      .map((a) => a.trim().replace(/^"|"$/g, ''))
      .filter((a) => a.length > 0);

    groups.push({ name, addresses });
  }

  return groups;
}
