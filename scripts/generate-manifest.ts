#!/usr/bin/env npx tsx

/**
 * Manifest Generation Script
 *
 * Generates a manifest file listing all Parquet files with:
 * - File paths and sizes
 * - Content hashes for change detection
 * - Routing table for workers
 * - Version tracking for updates
 *
 * This script can be used independently of the upload process
 * to pre-generate manifests or analyze file changes.
 */

import { createHash } from 'node:crypto';
import { readFile, writeFile, readdir, stat } from 'node:fs/promises';
import { join, relative, extname, dirname, basename } from 'node:path';
import { existsSync } from 'node:fs';

// Configuration
interface Config {
  sourceDirectory: string;
  outputPath: string;
  version?: string;
  includeRouting: boolean;
  maxFileSize: number;
}

// Manifest entry for a single file
interface ManifestEntry {
  hash: string;
  size: number;
  path: string;
  contentType: string;
  lastModified?: string;
}

// Routing rule for workers
interface RoutingRule {
  pattern: string;
  handler: 'static' | 'r2' | 'cache';
  cacheTtl?: number;
  headers?: Record<string, string>;
}

// Full manifest structure
interface Manifest {
  version: string;
  generatedAt: string;
  totalFiles: number;
  totalSize: number;
  parquetFiles: number;
  parquetSize: number;
  files: Record<string, ManifestEntry>;
  routing?: RoutingRule[];
  directories: DirectoryStats[];
}

// Directory statistics
interface DirectoryStats {
  path: string;
  fileCount: number;
  totalSize: number;
  parquetCount: number;
}

/**
 * Calculate a 32-character hex hash of file contents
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
 * Format bytes as human readable string
 */
function formatBytes(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let size = bytes;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }

  return `${size.toFixed(2)} ${units[unitIndex]}`;
}

/**
 * Recursively scan directory for files
 */
async function scanDirectory(
  directory: string,
  baseDirectory: string,
  maxFileSize: number
): Promise<{
  files: Map<string, { path: string; size: number; mtime: Date }>;
  oversized: Array<{ path: string; size: number }>;
}> {
  const files = new Map<string, { path: string; size: number; mtime: Date }>();
  const oversized: Array<{ path: string; size: number }> = [];

  async function scan(dir: string): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = join(dir, entry.name);

      if (entry.isDirectory()) {
        // Skip hidden directories and node_modules
        if (!entry.name.startsWith('.') && entry.name !== 'node_modules') {
          await scan(fullPath);
        }
      } else if (entry.isFile()) {
        const stats = await stat(fullPath);

        // Track oversized files separately
        if (stats.size > maxFileSize) {
          oversized.push({
            path: fullPath,
            size: stats.size,
          });
          continue;
        }

        // Create URL path from file path
        const relativePath = relative(baseDirectory, fullPath);
        const urlPath = '/' + relativePath.replace(/\\/g, '/');

        files.set(urlPath, {
          path: fullPath,
          size: stats.size,
          mtime: stats.mtime,
        });
      }
    }
  }

  await scan(directory);
  return { files, oversized };
}

/**
 * Calculate directory statistics
 */
function calculateDirectoryStats(
  files: Map<string, ManifestEntry>
): DirectoryStats[] {
  const dirStats = new Map<string, DirectoryStats>();

  for (const [path, entry] of files) {
    const dir = dirname(path);
    const isParquet = path.endsWith('.parquet');

    if (!dirStats.has(dir)) {
      dirStats.set(dir, {
        path: dir,
        fileCount: 0,
        totalSize: 0,
        parquetCount: 0,
      });
    }

    const stats = dirStats.get(dir)!;
    stats.fileCount++;
    stats.totalSize += entry.size;
    if (isParquet) {
      stats.parquetCount++;
    }
  }

  return Array.from(dirStats.values()).sort((a, b) => b.totalSize - a.totalSize);
}

/**
 * Generate routing rules for workers
 */
function generateRoutingRules(files: Map<string, ManifestEntry>): RoutingRule[] {
  const rules: RoutingRule[] = [];

  // Parquet files - serve with caching
  rules.push({
    pattern: '*.parquet',
    handler: 'static',
    cacheTtl: 86400 * 7, // 7 days
    headers: {
      'Content-Type': 'application/vnd.apache.parquet',
      'Cache-Control': 'public, max-age=604800, immutable',
    },
  });

  // JSON files - shorter cache
  rules.push({
    pattern: '*.json',
    handler: 'static',
    cacheTtl: 3600, // 1 hour
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=3600',
    },
  });

  // HTML files - no cache for dynamic content
  rules.push({
    pattern: '*.html',
    handler: 'static',
    cacheTtl: 0,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-cache',
    },
  });

  // Default catch-all
  rules.push({
    pattern: '*',
    handler: 'static',
    cacheTtl: 3600,
  });

  return rules;
}

/**
 * Generate manifest for all files
 */
async function generateManifest(config: Config): Promise<Manifest> {
  console.log('='.repeat(60));
  console.log('Manifest Generation');
  console.log('='.repeat(60));
  console.log(`\nSource: ${config.sourceDirectory}`);
  console.log(`Output: ${config.outputPath}`);
  console.log(`Max file size: ${formatBytes(config.maxFileSize)}`);

  // Scan directory
  console.log('\nScanning directory...');
  const { files, oversized } = await scanDirectory(
    config.sourceDirectory,
    config.sourceDirectory,
    config.maxFileSize
  );

  if (files.size === 0) {
    console.log('No files found.');
    throw new Error('No files found in source directory');
  }

  console.log(`Found ${files.size} files`);

  if (oversized.length > 0) {
    console.log(`\nWarning: ${oversized.length} files exceed size limit:`);
    for (const file of oversized.slice(0, 10)) {
      console.log(`  - ${file.path} (${formatBytes(file.size)})`);
    }
    if (oversized.length > 10) {
      console.log(`  ... and ${oversized.length - 10} more`);
    }
  }

  // Generate manifest entries
  console.log('\nProcessing files...');
  const manifestFiles: Record<string, ManifestEntry> = {};
  let totalSize = 0;
  let parquetFiles = 0;
  let parquetSize = 0;
  let processed = 0;

  for (const [urlPath, fileInfo] of files) {
    const content = await readFile(fileInfo.path);
    const hash = calculateHash(content);
    const isParquet = urlPath.endsWith('.parquet');

    manifestFiles[urlPath] = {
      hash,
      size: fileInfo.size,
      path: urlPath,
      contentType: getContentType(fileInfo.path),
      lastModified: fileInfo.mtime.toISOString(),
    };

    totalSize += fileInfo.size;
    if (isParquet) {
      parquetFiles++;
      parquetSize += fileInfo.size;
    }

    processed++;
    if (processed % 100 === 0) {
      process.stdout.write(`\rProcessed ${processed}/${files.size} files...`);
    }
  }

  console.log(`\rProcessed ${files.size} files                    `);

  // Calculate directory stats
  const directories = calculateDirectoryStats(new Map(Object.entries(manifestFiles)));

  // Generate routing rules
  const routing = config.includeRouting ? generateRoutingRules(new Map(Object.entries(manifestFiles))) : undefined;

  // Create manifest
  const manifest: Manifest = {
    version: config.version || new Date().toISOString().split('T')[0].replace(/-/g, ''),
    generatedAt: new Date().toISOString(),
    totalFiles: files.size,
    totalSize,
    parquetFiles,
    parquetSize,
    files: manifestFiles,
    routing,
    directories,
  };

  return manifest;
}

/**
 * Compare manifests and report changes
 */
async function compareManifests(
  oldManifest: Manifest,
  newManifest: Manifest
): Promise<{
  added: string[];
  removed: string[];
  modified: string[];
  unchanged: string[];
}> {
  const oldFiles = new Set(Object.keys(oldManifest.files));
  const newFiles = new Set(Object.keys(newManifest.files));

  const added: string[] = [];
  const removed: string[] = [];
  const modified: string[] = [];
  const unchanged: string[] = [];

  // Find added and modified files
  for (const path of newFiles) {
    if (!oldFiles.has(path)) {
      added.push(path);
    } else if (oldManifest.files[path].hash !== newManifest.files[path].hash) {
      modified.push(path);
    } else {
      unchanged.push(path);
    }
  }

  // Find removed files
  for (const path of oldFiles) {
    if (!newFiles.has(path)) {
      removed.push(path);
    }
  }

  return { added, removed, modified, unchanged };
}

/**
 * Parse command line arguments
 */
function parseArgs(): Partial<Config> {
  const args = process.argv.slice(2);
  const config: Partial<Config> = {};

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--source':
      case '-s':
        config.sourceDirectory = args[++i];
        break;
      case '--output':
      case '-o':
        config.outputPath = args[++i];
        break;
      case '--version':
      case '-v':
        config.version = args[++i];
        break;
      case '--routing':
        config.includeRouting = true;
        break;
      case '--no-routing':
        config.includeRouting = false;
        break;
      case '--max-size':
        config.maxFileSize = parseInt(args[++i], 10) * 1024 * 1024;
        break;
      case '--compare':
        // Compare mode - handled separately
        break;
      case '--help':
        console.log(`
Usage: generate-manifest.ts [options]

Options:
  --source, -s <dir>    Source directory to scan
  --output, -o <path>   Output path for manifest file
  --version, -v <ver>   Version string for manifest
  --routing             Include routing rules in manifest
  --no-routing          Exclude routing rules (default)
  --max-size <mb>       Maximum file size in MB (default: 25)
  --compare <old>       Compare with previous manifest
  --help                Show this help message

Examples:
  generate-manifest.ts --source ./public --output ./manifest.json
  generate-manifest.ts -s ./data -o ./manifest.json --routing
  generate-manifest.ts -s ./public -o ./new.json --compare ./old.json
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
    sourceDirectory: args.sourceDirectory || join(process.cwd(), 'packages/worker/public'),
    outputPath: args.outputPath || join(process.cwd(), 'assets-manifest.json'),
    version: args.version,
    includeRouting: args.includeRouting ?? true,
    maxFileSize: args.maxFileSize || 25 * 1024 * 1024,
  };

  if (!existsSync(config.sourceDirectory)) {
    console.error(`Error: Source directory does not exist: ${config.sourceDirectory}`);
    process.exit(1);
  }

  try {
    // Generate manifest
    const manifest = await generateManifest(config);

    // Check for comparison mode
    const compareIndex = process.argv.indexOf('--compare');
    if (compareIndex !== -1) {
      const oldManifestPath = process.argv[compareIndex + 1];
      if (existsSync(oldManifestPath)) {
        const oldManifest = JSON.parse(await readFile(oldManifestPath, 'utf-8')) as Manifest;
        const changes = await compareManifests(oldManifest, manifest);

        console.log('\n' + '='.repeat(60));
        console.log('Change Detection');
        console.log('='.repeat(60));
        console.log(`Added: ${changes.added.length} files`);
        console.log(`Modified: ${changes.modified.length} files`);
        console.log(`Removed: ${changes.removed.length} files`);
        console.log(`Unchanged: ${changes.unchanged.length} files`);

        if (changes.added.length > 0) {
          console.log('\nAdded files:');
          for (const path of changes.added.slice(0, 10)) {
            console.log(`  + ${path}`);
          }
          if (changes.added.length > 10) {
            console.log(`  ... and ${changes.added.length - 10} more`);
          }
        }

        if (changes.modified.length > 0) {
          console.log('\nModified files:');
          for (const path of changes.modified.slice(0, 10)) {
            console.log(`  ~ ${path}`);
          }
          if (changes.modified.length > 10) {
            console.log(`  ... and ${changes.modified.length - 10} more`);
          }
        }
      }
    }

    // Save manifest
    await writeFile(config.outputPath, JSON.stringify(manifest, null, 2));
    console.log(`\nManifest saved to ${config.outputPath}`);

    // Print summary
    console.log('\n' + '='.repeat(60));
    console.log('Summary');
    console.log('='.repeat(60));
    console.log(`Version: ${manifest.version}`);
    console.log(`Total files: ${manifest.totalFiles}`);
    console.log(`Total size: ${formatBytes(manifest.totalSize)}`);
    console.log(`Parquet files: ${manifest.parquetFiles}`);
    console.log(`Parquet size: ${formatBytes(manifest.parquetSize)}`);
    console.log(`Directories: ${manifest.directories.length}`);

    if (manifest.directories.length > 0) {
      console.log('\nTop directories by size:');
      for (const dir of manifest.directories.slice(0, 5)) {
        console.log(`  ${dir.path}: ${dir.fileCount} files (${formatBytes(dir.totalSize)})`);
      }
    }

    console.log('='.repeat(60));
  } catch (error) {
    console.error('\nManifest generation failed:', error);
    process.exit(1);
  }
}

main();
