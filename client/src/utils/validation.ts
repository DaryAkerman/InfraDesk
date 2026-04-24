// ─── Name / Slug ──────────────────────────────────────────────────────────────

/** Letters, numbers, and hyphens only. No spaces allowed. */
export function isValidSlug(s: string): boolean {
  return /^[a-zA-Z0-9][a-zA-Z0-9\-]*$/.test(s);
}

export function slugError(s: string): string | undefined {
  if (!s) return undefined; // empty handled by required checks
  if (!isValidSlug(s)) return 'Only letters, numbers, and hyphens — no spaces';
  return undefined;
}

// ─── IP Addresses ─────────────────────────────────────────────────────────────

/**
 * Valid address for source/destination address arrays.
 * Accepts: "*" (any) or IPv4 CIDR notation (e.g. 10.0.0.0/24).
 * Each octet must be 0–255, prefix must be 0–32.
 */
export function isValidCidr(s: string): boolean {
  if (s === '*') return true;
  const m = s.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/);
  if (!m) return false;
  const octs = [+m[1], +m[2], +m[3], +m[4]];
  const prefix = +m[5];
  return octs.every((o) => o >= 0 && o <= 255) && prefix >= 0 && prefix <= 32;
}

/**
 * Azure service tag (e.g. AzureCloud, Storage.WestEurope, Sql.EastUS2).
 * Starts with a letter, contains only letters, digits, and dots.
 */
export function isValidServiceTag(s: string): boolean {
  return /^[A-Za-z][A-Za-z0-9]*(\.[A-Za-z][A-Za-z0-9]*)*$/.test(s);
}

/**
 * Valid destination address for network rules.
 * Accepts: CIDR, "*", or an Azure service tag (e.g. AzureCloud, Storage.WestEurope).
 */
export function isValidCidrOrServiceTag(s: string): boolean {
  return isValidCidr(s) || isValidServiceTag(s);
}

/**
 * Valid plain IPv4 address (no CIDR prefix).
 * Used for single-IP fields like DNAT destination_address / translated_address.
 * Returns true for empty string (optional field).
 */
export function isValidIpv4(s: string): boolean {
  if (!s) return true;
  const m = s.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  return [+m[1], +m[2], +m[3], +m[4]].every((o) => o >= 0 && o <= 255);
}

// ─── IP Groups ────────────────────────────────────────────────────────────────

/** IP group name must be a key in the current policy's ip_group_map. */
export function isValidIpGroup(s: string, ipGroups: Record<string, string[]>): boolean {
  return s in ipGroups;
}

// ─── FQDNs ────────────────────────────────────────────────────────────────────

/**
 * Full FQDN — no wildcard prefix allowed (network rules).
 * e.g. google.com, time.windows.com
 */
export function isValidFqdn(s: string): boolean {
  return /^[a-zA-Z0-9][a-zA-Z0-9\-\.]*\.[a-zA-Z]{2,}$/.test(s);
}

/**
 * FQDN with optional leading wildcard (application rules).
 * e.g. google.com, *.google.com, *.windows.net
 */
export function isValidFqdnOrWildcard(s: string): boolean {
  return /^(\*\.)?[a-zA-Z0-9][a-zA-Z0-9\-\.]*\.[a-zA-Z]{2,}$/.test(s);
}

// ─── Ports ────────────────────────────────────────────────────────────────────

/**
 * Valid port value: a single port number (1–65535), a range (e.g. 8080-8090), or * (all).
 */
export function isValidPort(s: string): boolean {
  if (s === '*') return true;
  const range = s.match(/^(\d+)-(\d+)$/);
  if (range) {
    const lo = +range[1], hi = +range[2];
    return lo >= 1 && lo <= 65535 && hi >= 1 && hi <= 65535 && lo < hi;
  }
  const n = Number(s);
  return Number.isInteger(n) && n >= 1 && n <= 65535 && String(n) === s;
}

// ─── Protocols ────────────────────────────────────────────────────────────────

export const NETWORK_PROTOCOLS = ['TCP', 'UDP', 'ICMP', 'Any'] as const;
export const DNAT_PROTOCOLS = ['TCP', 'UDP'] as const;
export const APP_PROTOCOL_TYPES = ['Http', 'Https', 'Mssql'] as const;

/** Application protocol string format: "Type:Port" e.g. Https:443 */
export function isValidAppProtocolString(s: string): boolean {
  const m = s.match(/^([A-Za-z]+):(\d+)$/);
  if (!m) return false;
  const type = m[1];
  const port = +m[2];
  return (APP_PROTOCOL_TYPES as readonly string[]).includes(type) && port >= 1 && port <= 65535;
}
