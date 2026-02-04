#!/usr/bin/env npx tsx

/**
 * Cloudflare Workers Static Assets Direct Upload Script
 *
 * This script uploads Parquet files to Cloudflare Workers static assets
 * using the direct upload API.
 *
 * Features:
 * - Supports up to 100,000 files
 * - Handles files up to 25MB each
 * - Change detection via checksums
 * - Retry logic for failed uploads
 * - Progress reporting
 * - Manifest generation
 *
 * Reference: https://developers.cloudflare.com/workers/static-assets/direct-upload/
 */

import { createHash } from 'node:crypto';
import { readFile, writeFile, readdir, stat } from 'node:fs/promises';
import { join, relative, extname } from 'node:path';
import { existsSync } from 'node:fs';

// Configuration
interface Config {
  accountId: string;
  apiToken: string;
  scriptName: string;
  sourceDirectory: string;
  manifestPath: string;
  maxRetries: number;
  concurrency: number;
  maxFileSize: number; // 25MB limit for static assets
}

// Manifest entry for a single file
interface ManifestEntry {
  hash: string;
  size: number;
  path: string;
  contentType: string;
}

// Full manifest structure
interface Manifest {
  version: string;
  generatedAt: string;
  totalFiles: number;
  totalSize: number;
  files: Record<string, ManifestEntry>;
}

// Upload session response
interface UploadSessionResponse {
  success: boolean;
  result: {
    jwt: string;
    buckets: string[][];
  };
  errors?: Array<{ message: string }>;
}

// File upload response
interface FileUploadResponse {
  success: boolean;
  result?: {
    jwt: string;
  };
  errors?: Array<{ message: string }>;
}

// Progress tracker
interface ProgressTracker {
  total: number;
  uploaded: number;
  skipped: number;
  failed: number;
  startTime: number;
}

/**
 * Calculate a 32-character hex hash of file contents
 * Cloudflare expects this specific format
 */
function calculateHash(content: Buffer): string {
  return createHash('md5').update(content).digest('hex');
}

/**
 * Get content type for a file based on extension
 */
function getContentType(filePath: string): string {
  const ext = extname(filePath).toLowerCase();
  const contentTypes: Record<string, string> = {
    '.parquet': 'application/vnd.apache.parquet',
    '.json': 'application/json',
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'application/javascript',
    '.ts': 'application/typescript',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
    '.txt': 'text/plain',
    '.xml': 'application/xml',
  };
  return contentTypes[ext] || 'application/octet-stream';
}

/**
 * Recursively scan directory for files
 */
async function scanDirectory(
  directory: string,
  baseDirectory: string,
  maxFileSize: number
): Promise<Map<string, { path: string; size: number }>> {
  const files = new Map<string, { path: string; size: number }>();

  async function scan(dir: string): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = join(dir, entry.name);

      if (entry.isDirectory()) {
        await scan(fullPath);
      } else if (entry.isFile()) {
        const stats = await stat(fullPath);

        // Skip files larger than 25MB (Cloudflare limit)
        if (stats.size > maxFileSize) {
          console.warn(
            `Skipping ${fullPath}: file size ${formatBytes(stats.size)} exceeds ${formatBytes(maxFileSize)} limit`
          );
          continue;
        }

        // Create URL path from file path
        const relativePath = relative(baseDirectory, fullPath);
        const urlPath = '/' + relativePath.replace(/\\/g, '/');

        files.set(urlPath, {
          path: fullPath,
          size: stats.size,
        });
      }
    }
  }

  await scan(directory);
  return files;
}

/**
 * Format bytes as human readable string
 */
function formatBytes(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = bytes;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }

  return `${size.toFixed(2)} ${units[unitIndex]}`;
}

/**
 * Format duration as human readable string
 */
function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
  } else if (minutes > 0) {
    return `${minutes}m ${seconds % 60}s`;
  } else {
    return `${seconds}s`;
  }
}

/**
 * Print progress update
 */
function printProgress(progress: ProgressTracker): void {
  const elapsed = Date.now() - progress.startTime;
  const rate = progress.uploaded / (elapsed / 1000);
  const remaining = progress.total - progress.uploaded - progress.skipped - progress.failed;
  const eta = remaining > 0 && rate > 0 ? (remaining / rate) * 1000 : 0;

  process.stdout.write(
    `\rProgress: ${progress.uploaded}/${progress.total} uploaded, ` +
      `${progress.skipped} skipped, ${progress.failed} failed | ` +
      `${rate.toFixed(1)} files/sec | ETA: ${formatDuration(eta)}          `
  );
}

/**
 * Load existing manifest for change detection
 */
async function loadExistingManifest(manifestPath: string): Promise<Manifest | null> {
  try {
    if (existsSync(manifestPath)) {
      const content = await readFile(manifestPath, 'utf-8');
      return JSON.parse(content) as Manifest;
    }
  } catch (error) {
    console.warn('Could not load existing manifest:', error);
  }
  return null;
}

/**
 * Generate manifest for all files
 */
async function generateManifest(
  files: Map<string, { path: string; size: number }>,
  progress: ProgressTracker
): Promise<{ manifest: Manifest; fileContents: Map<string, Buffer> }> {
  const manifestFiles: Record<string, ManifestEntry> = {};
  const fileContents = new Map<string, Buffer>();
  let totalSize = 0;

  console.log('\nGenerating file manifest...');

  for (const [urlPath, fileInfo] of files) {
    const content = await readFile(fileInfo.path);
    const hash = calculateHash(content);

    manifestFiles[urlPath] = {
      hash,
      size: fileInfo.size,
      path: urlPath,
      contentType: getContentType(fileInfo.path),
    };

    fileContents.set(urlPath, content);
    totalSize += fileInfo.size;

    // Update progress periodically
    if (fileContents.size % 100 === 0) {
      process.stdout.write(`\rProcessed ${fileContents.size}/${files.size} files...`);
    }
  }

  console.log(`\rProcessed ${files.size} files (${formatBytes(totalSize)})          `);

  const manifest: Manifest = {
    version: new Date().toISOString().split('T')[0].replace(/-/g, ''),
    generatedAt: new Date().toISOString(),
    totalFiles: files.size,
    totalSize,
    files: manifestFiles,
  };

  return { manifest, fileContents };
}

/**
 * Register upload session with Cloudflare
 */
async function createUploadSession(
  config: Config,
  manifest: Manifest
): Promise<UploadSessionResponse> {
  const url = `https://api.cloudflare.com/client/v4/accounts/${config.accountId}/workers/scripts/${config.scriptName}/assets-upload-session`;

  // Convert manifest to Cloudflare format
  const cloudflareManifest: Record<string, { hash: string; size: number }> = {};
  for (const [path, entry] of Object.entries(manifest.files)) {
    cloudflareManifest[path] = {
      hash: entry.hash,
      size: entry.size,
    };
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ manifest: cloudflareManifest }),
  });

  const result = (await response.json()) as UploadSessionResponse;

  if (!response.ok || !result.success) {
    throw new Error(
      `Failed to create upload session: ${result.errors?.map((e) => e.message).join(', ') || response.statusText}`
    );
  }

  return result;
}

/**
 * Upload a batch of files
 */
async function uploadFileBatch(
  config: Config,
  jwt: string,
  hashes: string[],
  manifest: Manifest,
  fileContents: Map<string, Buffer>,
  progress: ProgressTracker
): Promise<string | null> {
  const url = `https://api.cloudflare.com/client/v4/accounts/${config.accountId}/workers/assets/upload?base64=true`;

  // Build multipart form data
  const boundary = `----CloudflareAssetUpload${Date.now()}`;
  const parts: Buffer[] = [];

  // Find files by hash
  const hashToPath = new Map<string, string>();
  for (const [path, entry] of Object.entries(manifest.files)) {
    hashToPath.set(entry.hash, path);
  }

  for (const hash of hashes) {
    const path = hashToPath.get(hash);
    if (!path) continue;

    const content = fileContents.get(path);
    if (!content) continue;

    const entry = manifest.files[path];
    const base64Content = content.toString('base64');

    // Add multipart form field
    parts.push(
      Buffer.from(
        `--${boundary}\r\n` +
          `Content-Disposition: form-data; name="${hash}"; filename="${hash}"\r\n` +
          `Content-Type: ${entry.contentType}\r\n\r\n`
      )
    );
    parts.push(Buffer.from(base64Content));
    parts.push(Buffer.from('\r\n'));
  }

  parts.push(Buffer.from(`--${boundary}--\r\n`));

  const body = Buffer.concat(parts);

  for (let attempt = 0; attempt < config.maxRetries; attempt++) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${jwt}`,
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
        },
        body,
      });

      const result = (await response.json()) as FileUploadResponse;

      if (response.ok && result.success) {
        progress.uploaded += hashes.length;
        printProgress(progress);
        return result.result?.jwt || null;
      }

      console.error(
        `\nUpload attempt ${attempt + 1} failed: ${result.errors?.map((e) => e.message).join(', ')}`
      );
    } catch (error) {
      console.error(`\nUpload attempt ${attempt + 1} error:`, error);
    }

    // Exponential backoff
    if (attempt < config.maxRetries - 1) {
      const delay = Math.pow(2, attempt) * 1000;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  progress.failed += hashes.length;
  return null;
}

/**
 * Deploy worker with assets
 */
async function deployWorker(
  config: Config,
  completionJwt: string
): Promise<void> {
  const url = `https://api.cloudflare.com/client/v4/accounts/${config.accountId}/workers/scripts/${config.scriptName}`;

  // Read worker script
  const workerPath = join(process.cwd(), 'packages/worker/dist/index.js');
  let workerScript: string;

  try {
    workerScript = await readFile(workerPath, 'utf-8');
  } catch {
    // Try alternative path
    const altPath = join(process.cwd(), 'packages/worker/src/index.ts');
    workerScript = await readFile(altPath, 'utf-8');
  }

  const metadata = {
    main_module: 'index.js',
    compatibility_date: '2024-12-01',
    compatibility_flags: ['nodejs_compat'],
    assets: {
      jwt: completionJwt,
    },
  };

  const boundary = `----CloudflareWorkerDeploy${Date.now()}`;
  const body = [
    `--${boundary}`,
    'Content-Disposition: form-data; name="metadata"',
    'Content-Type: application/json',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    'Content-Disposition: form-data; name="index.js"; filename="index.js"',
    'Content-Type: application/javascript',
    '',
    workerScript,
    `--${boundary}--`,
  ].join('\r\n');

  const response = await fetch(url, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${config.apiToken}`,
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
    },
    body,
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to deploy worker: ${error}`);
  }

  console.log('\nWorker deployed successfully!');
}

/**
 * Main upload function
 */
async function uploadAssets(config: Config): Promise<void> {
  console.log('='.repeat(60));
  console.log('Cloudflare Workers Static Assets Upload');
  console.log('='.repeat(60));
  console.log(`\nSource: ${config.sourceDirectory}`);
  console.log(`Script: ${config.scriptName}`);
  console.log(`Max file size: ${formatBytes(config.maxFileSize)}`);

  // Scan directory for files
  console.log('\nScanning directory for files...');
  const files = await scanDirectory(
    config.sourceDirectory,
    config.sourceDirectory,
    config.maxFileSize
  );

  if (files.size === 0) {
    console.log('No files found to upload.');
    return;
  }

  console.log(`Found ${files.size} files`);

  // Initialize progress tracker
  const progress: ProgressTracker = {
    total: files.size,
    uploaded: 0,
    skipped: 0,
    failed: 0,
    startTime: Date.now(),
  };

  // Load existing manifest for change detection
  const existingManifest = await loadExistingManifest(config.manifestPath);

  // Generate new manifest
  const { manifest, fileContents } = await generateManifest(files, progress);

  // Detect changes
  if (existingManifest) {
    let unchanged = 0;
    for (const [path, entry] of Object.entries(manifest.files)) {
      const existing = existingManifest.files[path];
      if (existing && existing.hash === entry.hash) {
        unchanged++;
      }
    }
    console.log(`\nChange detection: ${unchanged} unchanged, ${files.size - unchanged} new/modified`);
  }

  // Create upload session
  console.log('\nCreating upload session...');
  const session = await createUploadSession(config, manifest);

  console.log(`JWT valid for 1 hour`);
  console.log(`Buckets to upload: ${session.result.buckets.length}`);

  // Check if all files already exist
  if (session.result.buckets.length === 0 || session.result.buckets.every((b) => b.length === 0)) {
    console.log('\nAll files already exist on Cloudflare. Skipping upload.');
    progress.skipped = files.size;

    // Still need to deploy to update the worker
    console.log('\nDeploying worker...');
    await deployWorker(config, session.result.jwt);
  } else {
    // Upload files in batches
    console.log('\nUploading files...');
    let completionJwt = session.result.jwt;

    for (const bucket of session.result.buckets) {
      if (bucket.length === 0) continue;

      const result = await uploadFileBatch(
        config,
        completionJwt,
        bucket,
        manifest,
        fileContents,
        progress
      );

      if (result) {
        completionJwt = result;
      }
    }

    console.log('\n');

    // Deploy worker with assets
    if (progress.failed === 0) {
      console.log('Deploying worker...');
      await deployWorker(config, completionJwt);
    } else {
      console.error(`\n${progress.failed} files failed to upload. Skipping deployment.`);
      process.exit(1);
    }
  }

  // Save manifest
  await writeFile(config.manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`\nManifest saved to ${config.manifestPath}`);

  // Print summary
  const elapsed = Date.now() - progress.startTime;
  console.log('\n' + '='.repeat(60));
  console.log('Upload Summary');
  console.log('='.repeat(60));
  console.log(`Total files: ${progress.total}`);
  console.log(`Uploaded: ${progress.uploaded}`);
  console.log(`Skipped (unchanged): ${progress.skipped}`);
  console.log(`Failed: ${progress.failed}`);
  console.log(`Total size: ${formatBytes(manifest.totalSize)}`);
  console.log(`Duration: ${formatDuration(elapsed)}`);
  console.log('='.repeat(60));
}

/**
 * Verify upload by checking a sample of files
 */
async function verifyUpload(
  config: Config,
  manifest: Manifest,
  sampleSize: number = 10
): Promise<boolean> {
  console.log(`\nVerifying upload (sampling ${sampleSize} files)...`);

  const paths = Object.keys(manifest.files);
  const samplePaths = paths.sort(() => Math.random() - 0.5).slice(0, sampleSize);

  let verified = 0;
  let failed = 0;

  for (const path of samplePaths) {
    try {
      // Try to fetch the file from the worker
      const url = `https://${config.scriptName}.workers.dev${path}`;
      const response = await fetch(url, { method: 'HEAD' });

      if (response.ok) {
        verified++;
      } else {
        console.warn(`  Failed to verify: ${path} (${response.status})`);
        failed++;
      }
    } catch (error) {
      console.warn(`  Error verifying: ${path}`, error);
      failed++;
    }
  }

  console.log(`Verification: ${verified}/${sampleSize} passed`);
  return failed === 0;
}

/**
 * Parse command line arguments
 */
function parseArgs(): Partial<Config> {
  const args = process.argv.slice(2);
  const config: Partial<Config> = {};

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--account-id':
        config.accountId = args[++i];
        break;
      case '--api-token':
        config.apiToken = args[++i];
        break;
      case '--script-name':
        config.scriptName = args[++i];
        break;
      case '--source':
        config.sourceDirectory = args[++i];
        break;
      case '--manifest':
        config.manifestPath = args[++i];
        break;
      case '--max-retries':
        config.maxRetries = parseInt(args[++i], 10);
        break;
      case '--concurrency':
        config.concurrency = parseInt(args[++i], 10);
        break;
      case '--help':
        console.log(`
Usage: upload-assets.ts [options]

Options:
  --account-id <id>     Cloudflare account ID (or CF_ACCOUNT_ID env)
  --api-token <token>   Cloudflare API token (or CF_API_TOKEN env)
  --script-name <name>  Worker script name
  --source <dir>        Source directory containing files to upload
  --manifest <path>     Path to save/load manifest file
  --max-retries <n>     Maximum retry attempts (default: 3)
  --concurrency <n>     Concurrent uploads (default: 10)
  --help                Show this help message

Environment variables:
  CF_ACCOUNT_ID         Cloudflare account ID
  CF_API_TOKEN          Cloudflare API token
`);
        process.exit(0);
    }
  }

  return config;
}

/**
 * Main entry point
 */
async function main(): Promise<void> {
  const args = parseArgs();

  const config: Config = {
    accountId: args.accountId || process.env.CF_ACCOUNT_ID || '',
    apiToken: args.apiToken || process.env.CF_API_TOKEN || '',
    scriptName: args.scriptName || 'wiki-org-ai',
    sourceDirectory: args.sourceDirectory || join(process.cwd(), 'packages/worker/public'),
    manifestPath: args.manifestPath || join(process.cwd(), 'assets-manifest.json'),
    maxRetries: args.maxRetries || 3,
    concurrency: args.concurrency || 10,
    maxFileSize: 25 * 1024 * 1024, // 25MB
  };

  // Validate required config
  if (!config.accountId) {
    console.error('Error: Cloudflare account ID is required (--account-id or CF_ACCOUNT_ID)');
    process.exit(1);
  }

  if (!config.apiToken) {
    console.error('Error: Cloudflare API token is required (--api-token or CF_API_TOKEN)');
    process.exit(1);
  }

  if (!existsSync(config.sourceDirectory)) {
    console.error(`Error: Source directory does not exist: ${config.sourceDirectory}`);
    process.exit(1);
  }

  try {
    await uploadAssets(config);
  } catch (error) {
    console.error('\nUpload failed:', error);
    process.exit(1);
  }
}

main();
