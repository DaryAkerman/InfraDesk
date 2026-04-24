import { readBlob, writeBlobSafe, backupBlob, BlobConflictError, type BlobStorageConfig } from '../blob/blobClient.js';
import { parseGeneralSettings } from '../hcl/settingsParser.js';
import { applySettingsUpdate } from '../hcl/settingsPartialUpdater.js';
import type { GeneralSettingsState, GeneralSetting } from '../types/settings.js';
import type { EnvironmentKey } from '../types/firewall.js';
import { ENVIRONMENTS } from '../config/environments.js';

export { BlobConflictError };

// ─── Load ─────────────────────────────────────────────────────────────────────

export async function loadSettings(envKey: EnvironmentKey): Promise<GeneralSettingsState> {
  const envConfig = ENVIRONMENTS[envKey];
  const storageCfg: BlobStorageConfig = {
    storageAccountUrl: envConfig.storageAccountUrl,
    containerName: envConfig.containerName,
  };
  const { content, etag, lastModified } = await readBlob(envConfig.tfvarsFile, storageCfg);
  const settings = await parseGeneralSettings(content);

  return {
    environmentKey: envKey,
    settings,
    etag,
    lastModified: lastModified.toISOString(),
  };
}

// ─── Save ─────────────────────────────────────────────────────────────────────

export async function saveSettings(
  envKey: EnvironmentKey,
  settings: GeneralSetting[],
  currentEtag: string,
  changedBy: string
): Promise<GeneralSettingsState> {
  const envConfig = ENVIRONMENTS[envKey];
  const storageCfg: BlobStorageConfig = {
    storageAccountUrl: envConfig.storageAccountUrl,
    containerName: envConfig.containerName,
  };

  const { content: originalContent } = await readBlob(envConfig.tfvarsFile, storageCfg);
  const updatedContent = applySettingsUpdate(originalContent, settings);

  await backupBlob(envConfig.tfvarsFile, originalContent, storageCfg);

  const { etag, lastModified } = await writeBlobSafe(
    envConfig.tfvarsFile,
    updatedContent,
    storageCfg,
    { ifMatch: currentEtag }
  );

  return {
    environmentKey: envKey,
    settings,
    etag,
    lastModified: lastModified.toISOString(),
    lastModifiedBy: changedBy,
  };
}
