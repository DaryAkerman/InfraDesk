import type { IpGroup } from '../types/ipGroup.js';

const VALID_NAME_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9\-_.]*$/;
// IPv4 with optional CIDR prefix, or plain IPv4
const VALID_IP_REGEX =
  /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(\/(\d{1,2}))?$/;

function isValidOctet(n: number): boolean {
  return n >= 0 && n <= 255;
}

export function isValidIpOrCidr(value: string): boolean {
  const m = VALID_IP_REGEX.exec(value);
  if (!m) return false;
  const octets = [m[1], m[2], m[3], m[4]].map(Number);
  if (!octets.every(isValidOctet)) return false;
  if (m[6] !== undefined) {
    const prefix = Number(m[6]);
    if (prefix < 0 || prefix > 32) return false;
  }
  return true;
}

/**
 * Validate a single IpGroup entry.
 * Returns array of human-readable error strings (empty = valid).
 */
export function validateIpGroup(
  group: IpGroup,
  existingGroups: IpGroup[],
  /** Pass the original name when updating so duplicate check skips self */
  updatingName?: string
): string[] {
  const errors: string[] = [];

  // Name
  if (!group.name || group.name.trim() === '') {
    errors.push('Name is required.');
  } else if (!VALID_NAME_REGEX.test(group.name)) {
    errors.push(
      'Name must start with a letter or digit and contain only letters, digits, hyphens, underscores, or dots.'
    );
  } else {
    const duplicate = existingGroups.find(
      (g) => g.name === group.name && g.name !== updatingName
    );
    if (duplicate) {
      errors.push(`An IP group named "${group.name}" already exists.`);
    }
  }

  // Addresses
  if (!group.addresses || group.addresses.length === 0) {
    errors.push('At least one IP address or CIDR range is required.');
  } else {
    group.addresses.forEach((addr, i) => {
      if (!addr || addr.trim() === '') {
        errors.push(`Address at position ${i + 1} is empty.`);
      } else if (!isValidIpOrCidr(addr.trim())) {
        errors.push(
          `"${addr}" is not a valid IPv4 address or CIDR range (e.g. 10.0.0.0/24 or 10.0.0.1).`
        );
      }
    });
  }

  return errors;
}
