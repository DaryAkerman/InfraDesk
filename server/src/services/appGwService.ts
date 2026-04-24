import { readBlob, writeBlobSafe, backupBlob, BlobConflictError, type BlobStorageConfig } from '../blob/blobClient.js';
import { parseAppGwConfiguration } from '../hcl/appgwParser.js';
import { applyAppGwUpdate } from '../hcl/appgwPartialUpdater.js';
import type { AppGwEntry, AppGwState, EnvironmentKey } from '../types/appgw.js';
import { ENVIRONMENTS } from '../config/environments.js';

export { BlobConflictError };

// ─── Load ─────────────────────────────────────────────────────────────────────

export async function loadAppGw(envKey: EnvironmentKey): Promise<AppGwState> {
  const envConfig = ENVIRONMENTS[envKey];
  const storageCfg: BlobStorageConfig = {
    storageAccountUrl: envConfig.storageAccountUrl,
    containerName: envConfig.containerName,
  };
  const { content, etag, lastModified } = await readBlob(envConfig.tfvarsFile, storageCfg);
  const entries = await parseAppGwConfiguration(content);

  return {
    environmentKey: envKey,
    entries,
    etag,
    lastModified: lastModified.toISOString(),
  };
}

// ─── Save Helper ──────────────────────────────────────────────────────────────

async function saveAppGw(
  envKey: EnvironmentKey,
  entries: AppGwEntry[],
  currentEtag: string,
  changedBy: string
): Promise<AppGwState> {
  const envConfig = ENVIRONMENTS[envKey];
  const storageCfg: BlobStorageConfig = {
    storageAccountUrl: envConfig.storageAccountUrl,
    containerName: envConfig.containerName,
  };

  const { content: originalContent } = await readBlob(envConfig.tfvarsFile, storageCfg);
  const updatedContent = applyAppGwUpdate(originalContent, entries);

  await backupBlob(envConfig.tfvarsFile, originalContent, storageCfg);

  const { etag, lastModified } = await writeBlobSafe(
    envConfig.tfvarsFile,
    updatedContent,
    storageCfg,
    { ifMatch: currentEtag }
  );

  return {
    environmentKey: envKey,
    entries,
    etag,
    lastModified: lastModified.toISOString(),
    lastModifiedBy: changedBy,
  };
}

// ─── CRUD Operations ──────────────────────────────────────────────────────────

export async function createEntry(
  envKey: EnvironmentKey,
  entry: AppGwEntry,
  etag: string,
  changedBy: string
): Promise<AppGwState> {
  const current = await loadAppGw(envKey);
  const updatedEntries = [...current.entries, entry];
  return saveAppGw(envKey, updatedEntries, etag, changedBy);
}

export async function updateEntry(
  envKey: EnvironmentKey,
  entryKey: string,
  updated: Omit<AppGwEntry, 'key'>,
  etag: string,
  changedBy: string
): Promise<AppGwState> {
  const current = await loadAppGw(envKey);
  const updatedEntries = current.entries.map((e) =>
    e.key === entryKey ? { key: entryKey, ...updated } : e
  );
  return saveAppGw(envKey, updatedEntries, etag, changedBy);
}

export async function deleteEntry(
  envKey: EnvironmentKey,
  entryKey: string,
  etag: string,
  changedBy: string
): Promise<AppGwState> {
  const current = await loadAppGw(envKey);
  const updatedEntries = current.entries.filter((e) => e.key !== entryKey);
  return saveAppGw(envKey, updatedEntries, etag, changedBy);
}
