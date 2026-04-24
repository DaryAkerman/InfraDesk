import {
  readBlob,
  writeBlobSafe,
  backupBlob,
  BlobConflictError,
  type BlobStorageConfig,
} from '../blob/blobClient.js';
import { parseIpGroupMap } from '../hcl/ipGroupParser.js';
import { applyIpGroupUpdate } from '../hcl/ipGroupPartialUpdater.js';
import type { IpGroup, IpGroupState, EnvironmentKey } from '../types/ipGroup.js';
import { ENVIRONMENTS } from '../config/environments.js';

export { BlobConflictError };

// ─── Load ─────────────────────────────────────────────────────────────────────

export async function loadIpGroups(envKey: EnvironmentKey): Promise<IpGroupState> {
  const envConfig = ENVIRONMENTS[envKey];
  const storageCfg: BlobStorageConfig = {
    storageAccountUrl: envConfig.storageAccountUrl,
    containerName: envConfig.containerName,
  };
  const { content, etag, lastModified } = await readBlob(envConfig.tfvarsFile, storageCfg);
  const groups = parseIpGroupMap(content);

  return {
    environmentKey: envKey,
    groups,
    etag,
    lastModified: lastModified.toISOString(),
  };
}

// ─── Save Helper ──────────────────────────────────────────────────────────────

async function saveIpGroups(
  envKey: EnvironmentKey,
  groups: IpGroup[],
  currentEtag: string,
  changedBy: string
): Promise<IpGroupState> {
  const envConfig = ENVIRONMENTS[envKey];
  const storageCfg: BlobStorageConfig = {
    storageAccountUrl: envConfig.storageAccountUrl,
    containerName: envConfig.containerName,
  };

  const { content: originalContent } = await readBlob(envConfig.tfvarsFile, storageCfg);
  const updatedContent = applyIpGroupUpdate(originalContent, groups);

  await backupBlob(envConfig.tfvarsFile, originalContent, storageCfg);

  const { etag, lastModified } = await writeBlobSafe(
    envConfig.tfvarsFile,
    updatedContent,
    storageCfg,
    { ifMatch: currentEtag }
  );

  return {
    environmentKey: envKey,
    groups,
    etag,
    lastModified: lastModified.toISOString(),
    lastModifiedBy: changedBy,
  };
}

// ─── CRUD ─────────────────────────────────────────────────────────────────────

export async function createIpGroup(
  envKey: EnvironmentKey,
  group: IpGroup,
  etag: string,
  changedBy: string
): Promise<IpGroupState> {
  const current = await loadIpGroups(envKey);
  const updatedGroups = [...current.groups, group];
  return saveIpGroups(envKey, updatedGroups, etag, changedBy);
}

export async function updateIpGroup(
  envKey: EnvironmentKey,
  groupName: string,
  addresses: string[],
  etag: string,
  changedBy: string
): Promise<IpGroupState> {
  const current = await loadIpGroups(envKey);
  const updatedGroups = current.groups.map((g) =>
    g.name === groupName ? { name: groupName, addresses } : g
  );
  return saveIpGroups(envKey, updatedGroups, etag, changedBy);
}

export async function deleteIpGroup(
  envKey: EnvironmentKey,
  groupName: string,
  etag: string,
  changedBy: string
): Promise<IpGroupState> {
  const current = await loadIpGroups(envKey);
  const updatedGroups = current.groups.filter((g) => g.name !== groupName);
  return saveIpGroups(envKey, updatedGroups, etag, changedBy);
}
