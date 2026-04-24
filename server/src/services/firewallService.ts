import { v4 as uuidv4 } from 'uuid';
import { readBlob, writeBlobSafe, backupBlob, BlobConflictError, type BlobStorageConfig } from '../blob/blobClient.js';
import { parseTfvars } from '../hcl/parser.js';
import { applyRcgUpdate } from '../hcl/partialUpdater.js';
import type {
  FirewallPolicyState,
  RuleCollectionGroup,
  RuleCollection,
  AnyRule,
  EnvironmentKey,
  CreateRcgPayload,
  UpdateRcgPayload,
  CreateRcPayload,
  UpdateRcPayload,
} from '../types/firewall.js';
import { ENVIRONMENTS } from '../config/environments.js';

export { BlobConflictError };

// ─── Load ─────────────────────────────────────────────────────────────────────

export async function loadPolicy(envKey: EnvironmentKey): Promise<FirewallPolicyState> {
  const envConfig = ENVIRONMENTS[envKey];
  const storageCfg: BlobStorageConfig = { storageAccountUrl: envConfig.storageAccountUrl, containerName: envConfig.containerName };
  const { content, etag, lastModified } = await readBlob(envConfig.tfvarsFile, storageCfg);
  const { rcgs, ipGroups } = await parseTfvars(content, envConfig.policyId);

  return {
    environmentKey: envKey,
    policyName: envConfig.policyName,
    etag,
    rcgs,
    ipGroups,
    lastModified: lastModified.toISOString(),
  };
}

// ─── Save helper ──────────────────────────────────────────────────────────────

async function savePolicy(
  envKey: EnvironmentKey,
  rcgs: RuleCollectionGroup[],
  ipGroups: Record<string, string[]>,
  currentEtag: string,
  changedBy: string
): Promise<FirewallPolicyState> {
  const envConfig = ENVIRONMENTS[envKey];
  const storageCfg: BlobStorageConfig = { storageAccountUrl: envConfig.storageAccountUrl, containerName: envConfig.containerName };

  // Read current file content (to preserve other variables)
  const { content: originalContent } = await readBlob(envConfig.tfvarsFile, storageCfg);
  const updatedContent = applyRcgUpdate(originalContent, rcgs);

  // Backup the current file before overwriting (timestamped copy, Israel time)
  await backupBlob(envConfig.tfvarsFile, originalContent, storageCfg);

  const { etag, lastModified } = await writeBlobSafe(envConfig.tfvarsFile, updatedContent, storageCfg, {
    ifMatch: currentEtag,
  });

  return {
    environmentKey: envKey,
    policyName: envConfig.policyName,
    etag,
    rcgs,
    ipGroups,
    lastModified: lastModified.toISOString(),
    lastModifiedBy: changedBy,
  };
}

// ─── RCG Operations ───────────────────────────────────────────────────────────

export async function createRcg(
  envKey: EnvironmentKey,
  payload: CreateRcgPayload,
  etag: string,
  changedBy: string
): Promise<FirewallPolicyState> {
  const current = await loadPolicy(envKey);

  const newRcg: RuleCollectionGroup = {
    id: uuidv4(),
    rule_collection_group_name: payload.rule_collection_group_name,
    firewall_policy_id: ENVIRONMENTS[envKey].policyId,
    priority: payload.priority,
    rule_collections: [{ ...payload.initial_rule_collection, id: uuidv4() }],
  };

  const updatedRcgs = [...current.rcgs, newRcg];
  return savePolicy(envKey, updatedRcgs, current.ipGroups, etag, changedBy);
}

export async function updateRcg(
  envKey: EnvironmentKey,
  rcgId: string,
  payload: UpdateRcgPayload,
  etag: string,
  changedBy: string
): Promise<FirewallPolicyState> {
  const current = await loadPolicy(envKey);

  const updatedRcgs = current.rcgs.map((rcg) => {
    if (rcg.id !== rcgId) return rcg;
    return {
      ...rcg,
      rule_collection_group_name: payload.rule_collection_group_name ?? rcg.rule_collection_group_name,
      priority: payload.priority ?? rcg.priority,
    };
  });

  return savePolicy(envKey, updatedRcgs, current.ipGroups, etag, changedBy);
}

export async function deleteRcg(
  envKey: EnvironmentKey,
  rcgId: string,
  etag: string,
  changedBy: string
): Promise<FirewallPolicyState> {
  const current = await loadPolicy(envKey);
  const updatedRcgs = current.rcgs.filter((rcg) => rcg.id !== rcgId);
  return savePolicy(envKey, updatedRcgs, current.ipGroups, etag, changedBy);
}

// ─── Rule Collection Operations ───────────────────────────────────────────────

export async function createRc(
  envKey: EnvironmentKey,
  rcgId: string,
  payload: CreateRcPayload,
  etag: string,
  changedBy: string
): Promise<FirewallPolicyState> {
  const current = await loadPolicy(envKey);

  const newRc: RuleCollection = {
    id: uuidv4(),
    name: payload.name,
    type: payload.type,
    action: payload.action,
    rule_priority: payload.rule_priority,
    rules: [],
  };

  const updatedRcgs = current.rcgs.map((rcg) => {
    if (rcg.id !== rcgId) return rcg;
    return { ...rcg, rule_collections: [...rcg.rule_collections, newRc] };
  });

  return savePolicy(envKey, updatedRcgs, current.ipGroups, etag, changedBy);
}

export async function updateRc(
  envKey: EnvironmentKey,
  rcgId: string,
  rcId: string,
  payload: UpdateRcPayload,
  etag: string,
  changedBy: string
): Promise<FirewallPolicyState> {
  const current = await loadPolicy(envKey);

  const updatedRcgs = current.rcgs.map((rcg) => {
    if (rcg.id !== rcgId) return rcg;
    return {
      ...rcg,
      rule_collections: rcg.rule_collections.map((rc) => {
        if (rc.id !== rcId) return rc;
        return {
          ...rc,
          name: payload.name ?? rc.name,
          type: payload.type ?? rc.type,
          action: payload.action ?? rc.action,
          rule_priority: payload.rule_priority ?? rc.rule_priority,
        };
      }),
    };
  });

  return savePolicy(envKey, updatedRcgs, current.ipGroups, etag, changedBy);
}

export async function deleteRc(
  envKey: EnvironmentKey,
  rcgId: string,
  rcId: string,
  etag: string,
  changedBy: string
): Promise<FirewallPolicyState> {
  const current = await loadPolicy(envKey);

  const updatedRcgs = current.rcgs.map((rcg) => {
    if (rcg.id !== rcgId) return rcg;
    return {
      ...rcg,
      rule_collections: rcg.rule_collections.filter((rc) => rc.id !== rcId),
    };
  });

  return savePolicy(envKey, updatedRcgs, current.ipGroups, etag, changedBy);
}

// ─── Rule Operations ──────────────────────────────────────────────────────────

export async function createRule(
  envKey: EnvironmentKey,
  rcgId: string,
  rcId: string,
  rule: AnyRule,
  etag: string,
  changedBy: string
): Promise<FirewallPolicyState> {
  const current = await loadPolicy(envKey);

  const updatedRcgs = current.rcgs.map((rcg) => {
    if (rcg.id !== rcgId) return rcg;
    return {
      ...rcg,
      rule_collections: rcg.rule_collections.map((rc) => {
        if (rc.id !== rcId) return rc;
        return { ...rc, rules: [...rc.rules, rule] };
      }),
    };
  });

  return savePolicy(envKey, updatedRcgs, current.ipGroups, etag, changedBy);
}

export async function updateRule(
  envKey: EnvironmentKey,
  rcgId: string,
  rcId: string,
  ruleName: string,
  updatedRule: AnyRule,
  etag: string,
  changedBy: string
): Promise<FirewallPolicyState> {
  const current = await loadPolicy(envKey);

  const updatedRcgs = current.rcgs.map((rcg) => {
    if (rcg.id !== rcgId) return rcg;
    return {
      ...rcg,
      rule_collections: rcg.rule_collections.map((rc) => {
        if (rc.id !== rcId) return rc;
        return {
          ...rc,
          rules: rc.rules.map((r) => (r.name === ruleName ? updatedRule : r)),
        };
      }),
    };
  });

  return savePolicy(envKey, updatedRcgs, current.ipGroups, etag, changedBy);
}

export async function deleteRule(
  envKey: EnvironmentKey,
  rcgId: string,
  rcId: string,
  ruleName: string,
  etag: string,
  changedBy: string
): Promise<FirewallPolicyState> {
  const current = await loadPolicy(envKey);

  const updatedRcgs = current.rcgs.map((rcg) => {
    if (rcg.id !== rcgId) return rcg;
    return {
      ...rcg,
      rule_collections: rcg.rule_collections.map((rc) => {
        if (rc.id !== rcId) return rc;
        return { ...rc, rules: rc.rules.filter((r) => r.name !== ruleName) };
      }),
    };
  });

  return savePolicy(envKey, updatedRcgs, current.ipGroups, etag, changedBy);
}
