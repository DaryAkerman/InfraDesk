import type { IpGroup } from '../types/ipGroup.js';

/**
 * Serialize IpGroup[] back to the ip_group_map HCL block.
 * Output format:
 *   ip_group_map = {
 *     "key1" = ["addr1", "addr2"]
 *     "key2" = ["addr3"]
 *   }
 */
export function serializeIpGroupMap(groups: IpGroup[]): string {
  if (groups.length === 0) {
    return 'ip_group_map = {}';
  }

  // Find max name length for alignment
  const maxLen = Math.max(...groups.map((g) => g.name.length));

  const lines = groups.map((g) => {
    const padding = ' '.repeat(maxLen - g.name.length);
    const addrs = g.addresses.map((a) => `"${a}"`).join(', ');
    return `  "${g.name}"${padding} = [${addrs}]`;
  });

  return `ip_group_map = {\n${lines.join('\n')}\n}`;
}
