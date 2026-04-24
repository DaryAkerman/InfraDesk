import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { env } from '../config/env.js';
import type { BlobReadResult, BlobWriteOptions, BlobWriteResult } from './blobClient.js';
import { BlobConflictError } from './blobClient.js';

function resolveFilePath(blobName: string): string {
  const dir = path.resolve(env.LOCAL_STORAGE_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return path.join(dir, blobName);
}

/** Compute a deterministic ETag from file content. */
function computeEtag(content: string): string {
  return `"${crypto.createHash('md5').update(content).digest('hex')}"`;
}

export async function readBlobLocal(blobName: string): Promise<BlobReadResult> {
  const filePath = resolveFilePath(blobName);

  if (!fs.existsSync(filePath)) {
    // Return empty tfvars if file doesn't exist yet
    const emptyContent = '# Auto-created by InfraDesk\n';
    fs.writeFileSync(filePath, emptyContent, 'utf-8');
  }

  const content = fs.readFileSync(filePath, 'utf-8');
  const stat = fs.statSync(filePath);

  return {
    content,
    etag: computeEtag(content),
    lastModified: stat.mtime,
  };
}

export async function writeBlobLocal(
  blobName: string,
  content: string,
  options: BlobWriteOptions = {}
): Promise<BlobWriteResult> {
  const filePath = resolveFilePath(blobName);

  // Optimistic locking: verify ETag if provided
  if (options.ifMatch) {
    const current = fs.existsSync(filePath)
      ? fs.readFileSync(filePath, 'utf-8')
      : '';
    const currentEtag = computeEtag(current);
    if (currentEtag !== options.ifMatch) {
      throw new BlobConflictError();
    }
  }

  fs.writeFileSync(filePath, content, 'utf-8');
  const newEtag = computeEtag(content);

  return {
    etag: newEtag,
    lastModified: new Date(),
  };
}

/** Israel-time timestamp: HH-MM-SS-DD-MM-YYYY */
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

export async function backupBlobLocal(blobName: string, currentContent: string): Promise<void> {
  const backupName = `${blobName}-${israelTimestamp()}`;
  const backupPath = resolveFilePath(backupName);
  fs.writeFileSync(backupPath, currentContent, 'utf-8');
}
