import crypto from 'crypto';
import { DefaultAzureCredential } from '@azure/identity';
import { BlobServiceClient, ContainerClient } from '@azure/storage-blob';
import { env } from '../config/env.js';

// ─── Shared Types ─────────────────────────────────────────────────────────────

export interface BlobReadResult {
  content: string;
  etag: string;
  lastModified: Date;
}

export interface BlobWriteOptions {
  /** If provided, the upload only succeeds if the blob's current ETag matches. */
  ifMatch?: string;
}

export interface BlobWriteResult {
  etag: string;
  lastModified: Date;
}

export class BlobConflictError extends Error {
  constructor(message = 'Blob was modified by another process. Please reload and retry.') {
    super(message);
    this.name = 'BlobConflictError';
  }
}

// ─── OpenSSL-compatible AES-256-CBC encryption ────────────────────────────────
// Wire-compatible with: openssl enc -aes-256-cbc -pbkdf2 -pass pass:<PASSWORD>
// Decrypt with:         openssl enc -d -aes-256-cbc -pbkdf2 -pass pass:<PASSWORD> -in <file> -out <file>.dec

const OPENSSL_MAGIC    = Buffer.from('Salted__');   // 8-byte header OpenSSL writes
const PBKDF2_ITER      = 10000;                      // OpenSSL default for -pbkdf2
const PBKDF2_KEYIV_LEN = 48;                         // 32-byte key + 16-byte IV

/**
 * Encrypts plaintext using AES-256-CBC with a random salt and PBKDF2 key derivation.
 * Output format: "Salted__" (8 bytes) + salt (8 bytes) + ciphertext — identical to OpenSSL.
 * If BLOB_ENCRYPTION_PASSWORD is not set, returns the original UTF-8 bytes unencrypted.
 */
function encryptContent(plaintext: string): Buffer {
  const password = env.BLOB_ENCRYPTION_PASSWORD;
  if (!password) return Buffer.from(plaintext, 'utf-8');

  const salt      = crypto.randomBytes(8);
  const keyMat    = crypto.pbkdf2Sync(Buffer.from(password, 'utf-8'), salt, PBKDF2_ITER, PBKDF2_KEYIV_LEN, 'sha256');
  const key       = keyMat.subarray(0, 32);
  const iv        = keyMat.subarray(32, 48);
  const cipher    = crypto.createCipheriv('aes-256-cbc', key, iv);
  const encrypted = Buffer.concat([cipher.update(Buffer.from(plaintext, 'utf-8')), cipher.final()]);
  return Buffer.concat([OPENSSL_MAGIC, salt, encrypted]);
}

/**
 * Decrypts a buffer produced by encryptContent (or the OpenSSL command above).
 * If the buffer does not start with the OpenSSL magic header, it is returned as plain UTF-8
 * (handles unencrypted files and files written before encryption was enabled).
 */
function decryptContent(raw: Buffer): string {
  const password = env.BLOB_ENCRYPTION_PASSWORD;
  if (!password || !raw.subarray(0, 8).equals(OPENSSL_MAGIC)) {
    return raw.toString('utf-8');
  }

  const salt      = raw.subarray(8, 16);
  const ciphertext = raw.subarray(16);
  const keyMat    = crypto.pbkdf2Sync(Buffer.from(password, 'utf-8'), salt, PBKDF2_ITER, PBKDF2_KEYIV_LEN, 'sha256');
  const key       = keyMat.subarray(0, 32);
  const iv        = keyMat.subarray(32, 48);
  const decipher  = crypto.createDecipheriv('aes-256-cbc', key, iv);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf-8');
}

// ─── Azure Blob (production) ──────────────────────────────────────────────────

export interface BlobStorageConfig {
  storageAccountUrl: string;
  containerName: string;
}

// Cache one ContainerClient per (accountUrl, containerName) pair
const _containerClients = new Map<string, ContainerClient>();

function getContainerClient(cfg: BlobStorageConfig): ContainerClient {
  const key = `${cfg.storageAccountUrl}/${cfg.containerName}`;
  if (!_containerClients.has(key)) {
    const credential = new DefaultAzureCredential();
    const serviceClient = new BlobServiceClient(cfg.storageAccountUrl, credential);
    _containerClients.set(key, serviceClient.getContainerClient(cfg.containerName));
  }
  return _containerClients.get(key)!;
}

async function readBlobAzure(blobName: string, cfg: BlobStorageConfig): Promise<BlobReadResult> {
  const container = getContainerClient(cfg);
  const blobClient = container.getBlobClient(blobName);

  const downloadResponse = await blobClient.download();
  const properties = await blobClient.getProperties();

  const chunks: Buffer[] = [];
  for await (const chunk of downloadResponse.readableStreamBody as AsyncIterable<Buffer>) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  return {
    content: decryptContent(Buffer.concat(chunks)),
    etag: properties.etag ?? '',
    lastModified: properties.lastModified ?? new Date(),
  };
}

async function writeBlobAzure(
  blobName: string,
  content: string,
  cfg: BlobStorageConfig,
  options: BlobWriteOptions = {}
): Promise<BlobWriteResult> {
  const container = getContainerClient(cfg);
  const blockBlobClient = container.getBlockBlobClient(blobName);
  const buffer = encryptContent(content);

  const conditions = options.ifMatch ? { ifMatch: options.ifMatch } : {};

  const response = await blockBlobClient.upload(buffer, buffer.length, {
    blobHTTPHeaders: { blobContentType: 'application/octet-stream' },
    conditions,
  });

  return {
    etag: response.etag ?? '',
    lastModified: response.lastModified ?? new Date(),
  };
}

// ─── Israel-time timestamp for backup blob names ──────────────────────────────

function israelTimestamp(): string {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jerusalem',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
  return `${parts.hour}-${parts.minute}-${parts.second}-${parts.day}-${parts.month}-${parts.year}`;
}

async function backupBlobAzure(blobName: string, currentContent: string, cfg: BlobStorageConfig): Promise<void> {
  const container = getContainerClient(cfg);
  const backupName = `${blobName}-${israelTimestamp()}`;
  const backupClient = container.getBlockBlobClient(backupName);
  const buffer = encryptContent(currentContent);
  await backupClient.upload(buffer, buffer.length, {
    blobHTTPHeaders: { blobContentType: 'application/octet-stream' },
  });
}

// ─── Public API — routes to local filesystem or Azure based on config ─────────

export async function readBlob(blobName: string, cfg: BlobStorageConfig): Promise<BlobReadResult> {
  if (env.USE_LOCAL_STORAGE) {
    const { readBlobLocal } = await import('./localFileClient.js');
    return readBlobLocal(blobName);
  }
  return readBlobAzure(blobName, cfg);
}

export async function writeBlobSafe(
  blobName: string,
  content: string,
  cfg: BlobStorageConfig,
  options: BlobWriteOptions = {}
): Promise<BlobWriteResult> {
  if (env.USE_LOCAL_STORAGE) {
    const { writeBlobLocal } = await import('./localFileClient.js');
    return writeBlobLocal(blobName, content, options);
  }

  try {
    return await writeBlobAzure(blobName, content, cfg, options);
  } catch (err: unknown) {
    const storageError = err as { statusCode?: number };
    if (storageError?.statusCode === 412) {
      throw new BlobConflictError();
    }
    throw err;
  }
}

/**
 * Creates a timestamped backup of the current blob content before overwriting.
 * Backup blob name: `<blobName>-HH-MM-SS-DD-MM-YYYY` (Israel time, with seconds).
 * No-op if currentContent is blank.
 */
export async function backupBlob(blobName: string, currentContent: string, cfg: BlobStorageConfig): Promise<void> {
  if (!currentContent.trim()) return;
  if (env.USE_LOCAL_STORAGE) {
    const { backupBlobLocal } = await import('./localFileClient.js');
    return backupBlobLocal(blobName, currentContent);
  }
  return backupBlobAzure(blobName, currentContent, cfg);
}
