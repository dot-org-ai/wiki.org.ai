/**
 * File manifest generation for Cloudflare Workers
 * Generates manifest.json describing all partition files
 */

import { readdir, stat, writeFile, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname, relative, basename } from 'node:path';
import type {
  FileManifest,
  PartitionManifest,
  PartitionName,
} from './types.js';
import { PARTITION_CONFIG } from './types.js';

// =============================================================================
// Manifest Generation
// =============================================================================

/**
 * Scan a directory for data files and generate manifest
 */
export async function generateManifest(
  outputDir: string,
  version: string
): Promise<FileManifest> {
  // Initialize partition manifests with proper typing
  const partitionEntries = (Object.keys(PARTITION_CONFIG) as PartitionName[]).map(
    (partition): [PartitionName, PartitionManifest] => [
      partition,
      {
        files: [],
        count: 0,
        sizeBytes: 0,
        ranges: [],
      },
    ]
  );
  const partitions: Record<PartitionName, PartitionManifest> = Object.fromEntries(
    partitionEntries
  ) as Record<PartitionName, PartitionManifest>;

  // Scan for partition files
  for (const partition of Object.keys(PARTITION_CONFIG) as PartitionName[]) {
    const partitionDir = join(outputDir, partition);
    if (existsSync(partitionDir)) {
      const files = await scanPartitionFiles(partitionDir, partition);
      partitions[partition] = files;
    }
  }

  // Scan for properties file
  let propertiesInfo = { file: '', count: 0, sizeBytes: 0 };
  const propertiesPath = join(outputDir, 'properties.ndjson');
  const propertiesParquetPath = join(outputDir, 'properties.parquet');

  if (existsSync(propertiesParquetPath)) {
    const propStat = await stat(propertiesParquetPath);
    const count = await countNDJSONLines(propertiesPath);
    propertiesInfo = {
      file: 'properties.parquet',
      count,
      sizeBytes: propStat.size,
    };
  } else if (existsSync(propertiesPath)) {
    const propStat = await stat(propertiesPath);
    const count = await countNDJSONLines(propertiesPath);
    propertiesInfo = {
      file: 'properties.ndjson',
      count,
      sizeBytes: propStat.size,
    };
  }

  // Calculate totals
  let totalEntities = propertiesInfo.count;
  let totalSizeBytes = propertiesInfo.sizeBytes;
  let totalFiles = propertiesInfo.file ? 1 : 0;

  for (const partition of Object.values(partitions)) {
    totalEntities += partition.count;
    totalSizeBytes += partition.sizeBytes;
    totalFiles += partition.files.length;
  }

  return {
    version,
    generatedAt: new Date().toISOString(),
    totalEntities,
    totalSizeBytes,
    totalFiles,
    partitions,
    properties: propertiesInfo,
  };
}

/**
 * Scan partition directory for files
 */
async function scanPartitionFiles(
  partitionDir: string,
  partitionName: PartitionName
): Promise<PartitionManifest> {
  const manifest: PartitionManifest = {
    files: [],
    count: 0,
    sizeBytes: 0,
    ranges: [],
  };

  if (!existsSync(partitionDir)) {
    return manifest;
  }

  const entries = await readdir(partitionDir, { withFileTypes: true });
  const dataFiles: Array<{
    name: string;
    path: string;
    subIndex: number;
  }> = [];

  for (const entry of entries) {
    if (entry.isFile() && (entry.name.endsWith('.parquet') || entry.name.endsWith('.ndjson'))) {
      // Extract sub-index from filename (e.g., "0000.parquet" or "0000.ndjson")
      const match = entry.name.match(/^(\d{4})\.(parquet|ndjson)$/);
      if (match) {
        dataFiles.push({
          name: entry.name,
          path: join(partitionDir, entry.name),
          subIndex: parseInt(match[1], 10),
        });
      }
    }
  }

  // Sort by sub-index
  dataFiles.sort((a, b) => a.subIndex - b.subIndex);

  // Process each file
  for (const file of dataFiles) {
    const fileStat = await stat(file.path);
    const relativePath = `${partitionName}/${file.name.replace('.ndjson', '.parquet')}`;

    manifest.files.push(relativePath);
    manifest.sizeBytes += fileStat.size;

    // Count lines in NDJSON file
    let count = 0;
    const ndjsonPath = file.path.replace('.parquet', '.ndjson');
    if (existsSync(ndjsonPath)) {
      count = await countNDJSONLines(ndjsonPath);
    } else if (file.path.endsWith('.ndjson')) {
      count = await countNDJSONLines(file.path);
    }

    manifest.count += count;

    // Calculate ID range for this sub-partition
    const config = PARTITION_CONFIG[partitionName];
    const startId = file.subIndex * config.subPartitionSize;
    const endId = startId + config.subPartitionSize - 1;

    manifest.ranges?.push({
      file: relativePath,
      startId,
      endId,
      count,
      sizeBytes: fileStat.size,
    });
  }

  return manifest;
}

/**
 * Count lines in an NDJSON file (fast approximation)
 */
async function countNDJSONLines(filePath: string): Promise<number> {
  if (!existsSync(filePath)) {
    return 0;
  }

  try {
    const content = await readFile(filePath, 'utf-8');
    // Count non-empty lines
    return content.split('\n').filter((line) => line.trim().length > 0).length;
  } catch {
    return 0;
  }
}

/**
 * Write manifest to disk
 */
export async function writeManifest(
  manifest: FileManifest,
  outputDir: string
): Promise<string> {
  const manifestPath = join(outputDir, 'manifest.json');
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2));
  return manifestPath;
}

/**
 * Load manifest from disk
 */
export async function loadManifest(outputDir: string): Promise<FileManifest | null> {
  const manifestPath = join(outputDir, 'manifest.json');
  if (!existsSync(manifestPath)) {
    return null;
  }

  try {
    const content = await readFile(manifestPath, 'utf-8');
    return JSON.parse(content) as FileManifest;
  } catch {
    return null;
  }
}

// =============================================================================
// Manifest Utilities
// =============================================================================

/**
 * Format manifest as human-readable report
 */
export function formatManifestReport(manifest: FileManifest): string {
  const lines: string[] = [];

  lines.push('='.repeat(60));
  lines.push('Wikidata Partition Manifest');
  lines.push('='.repeat(60));
  lines.push(`Version:      ${manifest.version}`);
  lines.push(`Generated:    ${manifest.generatedAt}`);
  lines.push(`Total Files:  ${manifest.totalFiles.toLocaleString()}`);
  lines.push(`Total Size:   ${formatBytes(manifest.totalSizeBytes)}`);
  lines.push(`Total Items:  ${manifest.totalEntities.toLocaleString()}`);
  lines.push('');
  lines.push('Partitions:');
  lines.push('-'.repeat(60));

  // Sort partitions by count descending
  const sortedPartitions = Object.entries(manifest.partitions)
    .sort((a, b) => b[1].count - a[1].count);

  for (const [name, partition] of sortedPartitions) {
    lines.push(
      `  ${name.padEnd(15)} ${partition.count.toLocaleString().padStart(12)} items  ` +
      `${partition.files.length.toString().padStart(5)} files  ` +
      `${formatBytes(partition.sizeBytes).padStart(10)}`
    );
  }

  lines.push('-'.repeat(60));
  lines.push(
    `  ${'properties'.padEnd(15)} ${manifest.properties.count.toLocaleString().padStart(12)} props  ` +
    `${(1).toString().padStart(5)} files  ` +
    `${formatBytes(manifest.properties.sizeBytes).padStart(10)}`
  );

  lines.push('='.repeat(60));

  return lines.join('\n');
}

/**
 * Format bytes as human-readable string
 */
function formatBytes(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let unitIndex = 0;
  let value = bytes;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex++;
  }

  return `${value.toFixed(2)} ${units[unitIndex]}`;
}

/**
 * Validate manifest against actual files
 */
export async function validateManifest(
  manifest: FileManifest,
  outputDir: string
): Promise<{
  valid: boolean;
  errors: string[];
}> {
  const errors: string[] = [];

  // Check properties file
  if (manifest.properties.file) {
    const propsPath = join(outputDir, manifest.properties.file);
    if (!existsSync(propsPath)) {
      errors.push(`Missing properties file: ${manifest.properties.file}`);
    }
  }

  // Check partition files
  for (const [partitionName, partition] of Object.entries(manifest.partitions)) {
    for (const file of partition.files) {
      const filePath = join(outputDir, file);
      const ndjsonPath = filePath.replace('.parquet', '.ndjson');

      if (!existsSync(filePath) && !existsSync(ndjsonPath)) {
        errors.push(`Missing partition file: ${file}`);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Get files for a specific partition from manifest
 */
export function getPartitionFiles(
  manifest: FileManifest,
  partition: PartitionName
): string[] {
  return manifest.partitions[partition]?.files ?? [];
}

/**
 * Get files containing entities within an ID range
 */
export function getFilesForIdRange(
  manifest: FileManifest,
  partition: PartitionName,
  minId: number,
  maxId: number
): string[] {
  const partitionManifest = manifest.partitions[partition];
  if (!partitionManifest?.ranges) {
    return [];
  }

  return partitionManifest.ranges
    .filter((range) => range.startId <= maxId && range.endId >= minId)
    .map((range) => range.file);
}

/**
 * Get total count for a partition
 */
export function getPartitionCount(
  manifest: FileManifest,
  partition: PartitionName
): number {
  return manifest.partitions[partition]?.count ?? 0;
}

/**
 * Get partition containing the most entities
 */
export function getLargestPartition(manifest: FileManifest): {
  name: PartitionName;
  count: number;
} {
  let largest: { name: PartitionName; count: number } = {
    name: 'general',
    count: 0,
  };

  for (const [name, partition] of Object.entries(manifest.partitions) as [PartitionName, PartitionManifest][]) {
    if (partition.count > largest.count) {
      largest = { name, count: partition.count };
    }
  }

  return largest;
}
