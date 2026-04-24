import { serializeRuleCollectionGroups } from './serializer.js';
import type { RuleCollectionGroup } from '../types/firewall.js';

const RCG_BLOCK_REGEX = /^rule_collection_group_config\s*=\s*\{/m;

/**
 * Find the end of a top-level HCL block starting at `startIndex`.
 * Scans forward tracking brace depth until depth returns to 0.
 */
function findBlockEnd(content: string, startIndex: number): number {
  let depth = 0;
  let inString = false;
  let escape = false;

  for (let i = startIndex; i < content.length; i++) {
    const ch = content[i];

    if (escape) {
      escape = false;
      continue;
    }
    if (ch === '\\' && inString) {
      escape = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;

    if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return i + 1; // include the closing brace
      }
    }
  }

  return content.length;
}

/**
 * Replace the `rule_collection_groups = { ... }` block in the original tfvars
 * file content with a freshly serialized version, leaving all other variables
 * untouched.
 *
 * If no `rule_collection_groups` block is found, the new block is appended at
 * the end of the file.
 */
export function applyRcgUpdate(
  originalContent: string,
  rcgs: RuleCollectionGroup[]
): string {
  const newBlock = serializeRuleCollectionGroups(rcgs);

  const match = RCG_BLOCK_REGEX.exec(originalContent);

  if (!match) {
    // No existing block — append
    const separator = originalContent.endsWith('\n') ? '\n' : '\n\n';
    return originalContent + separator + newBlock + '\n';
  }

  // Find the opening brace position
  const assignmentStart = match.index;
  const braceIndex = originalContent.indexOf('{', assignmentStart);
  const blockEnd = findBlockEnd(originalContent, braceIndex);

  const before = originalContent.slice(0, assignmentStart);
  const after = originalContent.slice(blockEnd);

  // Preserve trailing newline from original
  return before + newBlock + after;
}
