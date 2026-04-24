import { readBlob, writeBlobSafe, backupBlob, BlobConflictError, type BlobStorageConfig } from '../blob/blobClient.js';
import { parseWafPolicyConfig } from '../hcl/wafPolicyParser.js';
import { applyWafPolicyUpdate } from '../hcl/wafPolicyUpdater.js';
import type { WafPolicyState, WafPolicyConfig } from '../types/wafPolicy.js';
import type { EnvironmentKey } from '../types/firewall.js';
import { ENVIRONMENTS } from '../config/environments.js';

export { BlobConflictError };

// ─── Load ─────────────────────────────────────────────────────────────────────

export async function loadWafPolicy(envKey: EnvironmentKey): Promise<WafPolicyState> {
  const envConfig = ENVIRONMENTS[envKey];
  const storageCfg: BlobStorageConfig = {
    storageAccountUrl: envConfig.storageAccountUrl,
    containerName: envConfig.containerName,
  };
  const { content, etag, lastModified } = await readBlob(envConfig.tfvarsFile, storageCfg);
  const config = await parseWafPolicyConfig(content);

  return {
    environmentKey: envKey,
    config,
    etag,
    lastModified: lastModified.toISOString(),
  };
}

// ─── Save ─────────────────────────────────────────────────────────────────────

export async function saveWafPolicy(
  envKey: EnvironmentKey,
  config: WafPolicyConfig,
  currentEtag: string,
  changedBy: string
): Promise<WafPolicyState> {
  const envConfig = ENVIRONMENTS[envKey];
  const storageCfg: BlobStorageConfig = {
    storageAccountUrl: envConfig.storageAccountUrl,
    containerName: envConfig.containerName,
  };

  const { content: originalContent } = await readBlob(envConfig.tfvarsFile, storageCfg);
  const updatedContent = applyWafPolicyUpdate(originalContent, config);

  await backupBlob(envConfig.tfvarsFile, originalContent, storageCfg);

  const { etag, lastModified } = await writeBlobSafe(
    envConfig.tfvarsFile,
    updatedContent,
    storageCfg,
    { ifMatch: currentEtag }
  );

  return {
    environmentKey: envKey,
    config,
    etag,
    lastModified: lastModified.toISOString(),
    lastModifiedBy: changedBy,
  };
}
