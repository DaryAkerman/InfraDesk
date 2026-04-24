/**
 * One-shot script: encrypts and uploads ./testing/dev.tfvars to the Azure Storage Account
 * configured in the server .env file.
 *
 * Usage (from the repo root):
 *   npm run upload-dev
 *
 * The app's managed identity / service principal (AZURE_CLIENT_ID) must have
 * the "Storage Blob Data Contributor" role on the container.
 *
 * The file is encrypted with AES-256-CBC (OpenSSL-compatible) before upload.
 * Decrypt locally with Git Bash:
 *   openssl enc -d -aes-256-cbc -pbkdf2 -pass pass:<PASSWORD> -in dev.tfvars -out dev.tfvars.dec
 *
 * If the blob already exists it will be overwritten without backup — intentional for initial seeding.
 */

import crypto from 'crypto';
import * as path from 'path';
import * as fs from 'fs';
import * as url from 'url';
import { config } from 'dotenv';

// Load .env from the server root (one directory up from scripts/)
const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
config({ path: path.resolve(__dirname, '..', '.env') });

import { DefaultAzureCredential } from '@azure/identity';
import { BlobServiceClient } from '@azure/storage-blob';

// ─── OpenSSL-compatible AES-256-CBC encrypt ───────────────────────────────────

const OPENSSL_MAGIC    = Buffer.from('Salted__');
const PBKDF2_ITER      = 10000;
const PBKDF2_KEYIV_LEN = 48;

function encryptContent(plaintext: string, password: string): Buffer {
  const salt      = crypto.randomBytes(8);
  const keyMat    = crypto.pbkdf2Sync(Buffer.from(password, 'utf-8'), salt, PBKDF2_ITER, PBKDF2_KEYIV_LEN, 'sha256');
  const key       = keyMat.subarray(0, 32);
  const iv        = keyMat.subarray(32, 48);
  const cipher    = crypto.createCipheriv('aes-256-cbc', key, iv);
  const encrypted = Buffer.concat([cipher.update(Buffer.from(plaintext, 'utf-8')), cipher.final()]);
  return Buffer.concat([OPENSSL_MAGIC, salt, encrypted]);
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const accountUrl    = process.env.AZURE_STORAGE_ACCOUNT_URL_DEV?.trim();
  const containerName = process.env.BLOB_CONTAINER_NAME_DEV?.trim();
  const password      = process.env.BLOB_ENCRYPTION_PASSWORD?.trim();

  if (!accountUrl || !containerName) {
    console.error('❌  Missing AZURE_STORAGE_ACCOUNT_URL_DEV or BLOB_CONTAINER_NAME_DEV in .env');
    process.exit(1);
  }

  const localPath = path.resolve(__dirname, '..', 'testing', 'dev.tfvars');
  if (!fs.existsSync(localPath)) {
    console.error(`❌  File not found: ${localPath}`);
    process.exit(1);
  }

  const plaintext = fs.readFileSync(localPath, 'utf-8');
  const blobName  = 'dev.tfvars';

  const buffer = password
    ? encryptContent(plaintext, password)
    : Buffer.from(plaintext, 'utf-8');

  console.log(`Uploading  ${localPath}`);
  console.log(`       →   ${accountUrl}/${containerName}/${blobName}`);
  console.log(`Encrypted  ${password ? 'yes (AES-256-CBC PBKDF2)' : 'no'}`);

  const credential      = new DefaultAzureCredential();
  const serviceClient   = new BlobServiceClient(accountUrl, credential);
  const containerClient = serviceClient.getContainerClient(containerName);
  const blockBlobClient = containerClient.getBlockBlobClient(blobName);

  await blockBlobClient.upload(buffer, buffer.length, {
    blobHTTPHeaders: { blobContentType: password ? 'application/octet-stream' : 'text/plain' },
  });

  console.log('✅  Uploaded successfully.');
}

main().catch((err: Error) => {
  console.error('❌  Upload failed:', err.message);
  process.exit(1);
});
