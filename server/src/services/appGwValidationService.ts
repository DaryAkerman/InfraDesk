import type { AppGwEntry, AppGwProbe, AppGwRewriteRuleSet } from '../types/appgw.js';

export interface ValidationError {
  field: string;
  message: string;
}

// ─── Primitive Validators ─────────────────────────────────────────────────────

function isValidPort(port: number): boolean {
  return Number.isInteger(port) && port >= 1 && port <= 65535;
}

function isValidIpv4(ip: string): boolean {
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return false;
  return parts.every((p) => {
    const n = Number(p);
    return /^\d+$/.test(p) && n >= 0 && n <= 255;
  });
}

function isValidSlug(s: string): boolean {
  return /^[a-zA-Z0-9][a-zA-Z0-9\-_]*$/.test(s);
}

function isValidStatusCodeRange(s: string): boolean {
  return /^\d{3}(-\d{3})?$/.test(s.trim());
}

function isValidPath(s: string): boolean {
  return s.startsWith('/');
}

// ─── Section Validators ───────────────────────────────────────────────────────

function validateBackendPool(entry: AppGwEntry, prefix: string): ValidationError[] {
  const errors: ValidationError[] = [];
  const pool = entry.backend_address_pool;
  if (!pool.name) {
    errors.push({ field: `${prefix}backend_address_pool.name`, message: 'Backend pool name is required' });
  }
  const hasFqdns = pool.fqdns && pool.fqdns.length > 0;
  const hasIps = pool.ip_addresses && pool.ip_addresses.length > 0;
  if (!hasFqdns && !hasIps) {
    errors.push({
      field: `${prefix}backend_address_pool`,
      message: 'Backend pool must have at least one FQDN or IP address',
    });
  }
  if (hasIps) {
    for (const ip of pool.ip_addresses!) {
      if (!isValidIpv4(ip)) {
        errors.push({
          field: `${prefix}backend_address_pool.ip_addresses`,
          message: `Invalid IPv4 address: "${ip}"`,
        });
      }
    }
  }
  return errors;
}

function validateHttpSettings(entry: AppGwEntry, prefix: string): ValidationError[] {
  const errors: ValidationError[] = [];
  const s = entry.backend_http_settings;
  if (!s.name) {
    errors.push({ field: `${prefix}backend_http_settings.name`, message: 'HTTP settings name is required' });
  }
  if (!['Http', 'Https'].includes(s.protocol)) {
    errors.push({ field: `${prefix}backend_http_settings.protocol`, message: 'Protocol must be Http or Https' });
  }
  if (!isValidPort(s.port)) {
    errors.push({ field: `${prefix}backend_http_settings.port`, message: 'Port must be between 1 and 65535' });
  }
  return errors;
}

function validateListeners(entry: AppGwEntry, prefix: string): ValidationError[] {
  const errors: ValidationError[] = [];
  if (!entry.listeners || entry.listeners.length === 0) {
    errors.push({ field: `${prefix}listeners`, message: 'At least one listener is required' });
    return errors;
  }
  for (let i = 0; i < entry.listeners.length; i++) {
    const l = entry.listeners[i];
    const lp = `${prefix}listeners[${i}]`;
    if (!l.name) errors.push({ field: `${lp}.name`, message: 'Listener name is required' });
    if (!['Http', 'Https'].includes(l.protocol)) {
      errors.push({ field: `${lp}.protocol`, message: 'Listener protocol must be Http or Https' });
    }
    if (!l.host_names || l.host_names.length === 0) {
      errors.push({ field: `${lp}.host_names`, message: 'At least one hostname is required' });
    }
    if (l.frontend_type && !['private', 'public'].includes(l.frontend_type)) {
      errors.push({ field: `${lp}.frontend_type`, message: 'Frontend type must be "private" or "public"' });
    }
  }
  return errors;
}

function validateRoutingRules(entry: AppGwEntry, prefix: string): ValidationError[] {
  const errors: ValidationError[] = [];
  const listenerNames = new Set(entry.listeners.map((l) => l.name));

  if (!entry.request_routing_rules || entry.request_routing_rules.length === 0) {
    errors.push({ field: `${prefix}request_routing_rules`, message: 'At least one routing rule is required' });
    return errors;
  }
  for (let i = 0; i < entry.request_routing_rules.length; i++) {
    const r = entry.request_routing_rules[i];
    const rp = `${prefix}request_routing_rules[${i}]`;
    if (!r.name) errors.push({ field: `${rp}.name`, message: 'Routing rule name is required' });
    if (!r.http_listener_name) {
      errors.push({ field: `${rp}.http_listener_name`, message: 'Listener name reference is required' });
    } else if (!listenerNames.has(r.http_listener_name)) {
      errors.push({
        field: `${rp}.http_listener_name`,
        message: `Listener "${r.http_listener_name}" does not exist in this entry's listeners`,
      });
    }
    if (!Number.isInteger(r.priority) || r.priority < 1) {
      errors.push({ field: `${rp}.priority`, message: 'Priority must be a positive integer' });
    }
  }
  return errors;
}

function validateProbe(probe: AppGwProbe, prefix: string): ValidationError[] {
  const errors: ValidationError[] = [];
  if (!probe.name) errors.push({ field: `${prefix}probe.name`, message: 'Probe name is required' });
  if (!['Http', 'Https'].includes(probe.protocol)) {
    errors.push({ field: `${prefix}probe.protocol`, message: 'Probe protocol must be Http or Https' });
  }
  if (!isValidPath(probe.path)) {
    errors.push({ field: `${prefix}probe.path`, message: 'Probe path must start with /' });
  }
  if (!Number.isInteger(probe.interval) || probe.interval < 1 || probe.interval > 3600) {
    errors.push({ field: `${prefix}probe.interval`, message: 'Probe interval must be between 1 and 3600 seconds' });
  }
  if (!Number.isInteger(probe.timeout) || probe.timeout < 1) {
    errors.push({ field: `${prefix}probe.timeout`, message: 'Probe timeout must be a positive integer' });
  }
  if (probe.timeout >= probe.interval) {
    errors.push({ field: `${prefix}probe.timeout`, message: 'Probe timeout must be less than the interval' });
  }
  if (!Number.isInteger(probe.unhealthy_threshold) || probe.unhealthy_threshold < 1 || probe.unhealthy_threshold > 20) {
    errors.push({ field: `${prefix}probe.unhealthy_threshold`, message: 'Unhealthy threshold must be between 1 and 20' });
  }
  if (probe.match) {
    for (const sc of probe.match.status_code) {
      if (!isValidStatusCodeRange(sc)) {
        errors.push({
          field: `${prefix}probe.match.status_code`,
          message: `Invalid status code range: "${sc}" (expected format: "200" or "200-404")`,
        });
      }
    }
  }
  return errors;
}

function validateRewriteRuleSet(rws: AppGwRewriteRuleSet, prefix: string): ValidationError[] {
  const errors: ValidationError[] = [];
  if (!rws.name) {
    errors.push({ field: `${prefix}rewrite_rule_set.name`, message: 'Rewrite rule set name is required' });
  }
  for (let i = 0; i < rws.rewrite_rules.length; i++) {
    const r = rws.rewrite_rules[i];
    const rp = `${prefix}rewrite_rule_set.rewrite_rules[${i}]`;
    if (!r.name) errors.push({ field: `${rp}.name`, message: 'Rewrite rule name is required' });
    if (!Number.isInteger(r.rule_sequence) || r.rule_sequence < 1) {
      errors.push({ field: `${rp}.rule_sequence`, message: 'Rule sequence must be a positive integer' });
    }
    for (let j = 0; j < r.response_header_config.length; j++) {
      const hc = r.response_header_config[j];
      const hp = `${rp}.response_header_config[${j}]`;
      if (!hc.header_name) errors.push({ field: `${hp}.header_name`, message: 'Header name is required' });
      if (!hc.header_value) errors.push({ field: `${hp}.header_value`, message: 'Header value is required' });
    }
  }
  return errors;
}

// ─── Main Validator ───────────────────────────────────────────────────────────

/**
 * Validate an AppGw entry payload.
 * Pass `existingEntries` and optionally `skipKey` (for update, to exclude itself) for cross-entry checks.
 */
export function validateEntry(
  entry: AppGwEntry,
  existingEntries: AppGwEntry[],
  skipKey?: string
): ValidationError[] {
  const errors: ValidationError[] = [];
  const prefix = '';

  // Entry key validation
  if (!entry.key) {
    errors.push({ field: 'key', message: 'Entry key is required' });
  } else if (!isValidSlug(entry.key)) {
    errors.push({ field: 'key', message: 'Key must start with a letter or digit and contain only letters, digits, hyphens, and underscores' });
  } else {
    // Duplicate key check
    const duplicate = existingEntries.find((e) => e.key === entry.key && e.key !== skipKey);
    if (duplicate) {
      errors.push({ field: 'key', message: `An entry with key "${entry.key}" already exists` });
    }
  }

  errors.push(...validateBackendPool(entry, prefix));
  errors.push(...validateHttpSettings(entry, prefix));
  errors.push(...validateListeners(entry, prefix));
  errors.push(...validateRoutingRules(entry, prefix));

  if (entry.probe) {
    errors.push(...validateProbe(entry.probe, prefix));
  }
  if (entry.rewrite_rule_set) {
    errors.push(...validateRewriteRuleSet(entry.rewrite_rule_set, prefix));
  }

  // Cross-entry priority uniqueness
  const usedPriorities = new Map<number, string>();
  for (const e of existingEntries) {
    if (e.key === skipKey) continue;
    for (const r of e.request_routing_rules) {
      usedPriorities.set(r.priority, e.key);
    }
  }
  for (const r of entry.request_routing_rules ?? []) {
    if (usedPriorities.has(r.priority)) {
      errors.push({
        field: 'request_routing_rules',
        message: `Routing rule priority ${r.priority} is already used by entry "${usedPriorities.get(r.priority)}"`,
      });
    }
  }

  return errors;
}

/**
 * Check for a duplicate entry key (used separately from full validation).
 */
export function findEntryKeyConflict(
  entries: AppGwEntry[],
  key: string,
  skipKey?: string
): boolean {
  return entries.some((e) => e.key === key && e.key !== skipKey);
}
