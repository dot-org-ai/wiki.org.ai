/**
 * Wikidata dump download utilities
 * Supports resume for large downloads (~100GB)
 */

import { createWriteStream, existsSync, statSync } from 'node:fs';
import { mkdir, stat, rename, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { createGunzip } from 'node:zlib';

/**
 * Wikidata dump URLs
 */
export const WIKIDATA_DUMPS = {
  /** Latest complete JSON dump */
  latestAll: 'https://dumps.wikimedia.org/wikidatawiki/entities/latest-all.json.gz',
  /** Latest lexemes JSON dump */
  latestLexemes: 'https://dumps.wikimedia.org/wikidatawiki/entities/latest-lexemes.json.gz',
  /** Dump index page */
  index: 'https://dumps.wikimedia.org/wikidatawiki/entities/',
} as const;

/**
 * Download options
 */
export interface DownloadOptions {
  /** Output directory */
  outputDir: string;
  /** Overwrite existing files */
  overwrite?: boolean;
  /** Progress callback */
  onProgress?: (downloaded: number, total: number | null, resumed: boolean) => void;
  /** Decompress the file */
  decompress?: boolean;
  /** Enable resume support for interrupted downloads */
  resume?: boolean;
}

/**
 * Download result
 */
export interface DownloadResult {
  /** Path to the downloaded file */
  filePath: string;
  /** Total bytes downloaded */
  bytesDownloaded: number;
  /** Duration in milliseconds */
  duration: number;
  /** Whether download was resumed */
  resumed: boolean;
  /** Bytes that were already downloaded (if resumed) */
  resumedBytes: number;
}

/**
 * Download a Wikidata dump file with resume support
 */
export async function downloadDump(
  url: string,
  options: DownloadOptions
): Promise<DownloadResult> {
  const { outputDir, overwrite = false, onProgress, decompress = false, resume = true } = options;

  // Create output directory if needed
  await mkdir(outputDir, { recursive: true });

  // Determine output filename
  const urlFilename = url.split('/').pop() ?? 'dump.json.gz';
  const outputFilename = decompress ? urlFilename.replace('.gz', '') : urlFilename;
  const filePath = join(outputDir, outputFilename);
  const partialPath = `${filePath}.partial`;

  // Check if file exists
  if (!overwrite && existsSync(filePath)) {
    throw new Error(`File already exists: ${filePath}. Use overwrite option to replace.`);
  }

  const startTime = Date.now();
  let bytesDownloaded = 0;
  let resumedBytes = 0;
  let resumed = false;

  // Check for partial download to resume
  const headers: Record<string, string> = {};
  if (resume && existsSync(partialPath) && !decompress) {
    try {
      const partialStats = statSync(partialPath);
      resumedBytes = partialStats.size;
      headers['Range'] = `bytes=${resumedBytes}-`;
      resumed = true;
    } catch {
      // Partial file doesn't exist or can't be read, start fresh
    }
  }

  // Fetch the file
  const response = await fetch(url, { headers });

  // Handle resume response
  if (resumed && response.status === 206) {
    // Partial content, resume works
    bytesDownloaded = resumedBytes;
  } else if (resumed && response.status === 200) {
    // Server doesn't support resume, start fresh
    resumed = false;
    resumedBytes = 0;
    try {
      await unlink(partialPath);
    } catch {
      // Ignore if can't delete
    }
  } else if (!response.ok) {
    throw new Error(`Failed to download: ${response.status} ${response.statusText}`);
  }

  const contentLength = response.headers.get('content-length');
  const contentRange = response.headers.get('content-range');

  // Calculate total size
  let totalBytes: number | null = null;
  if (contentRange) {
    // Format: bytes 0-1234/5678
    const match = contentRange.match(/\/(\d+)$/);
    if (match) {
      totalBytes = parseInt(match[1], 10);
    }
  } else if (contentLength) {
    totalBytes = parseInt(contentLength, 10) + resumedBytes;
  }

  if (!response.body) {
    throw new Error('Response body is null');
  }

  // Create write stream (append if resuming)
  const writeStream = createWriteStream(
    decompress ? filePath : partialPath,
    resumed ? { flags: 'a' } : undefined
  );

  // Create a transform stream to track progress
  const progressTransform = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      bytesDownloaded += chunk.length;
      onProgress?.(bytesDownloaded, totalBytes, resumed);
      controller.enqueue(chunk);
    },
  });

  // Build the pipeline
  const readable = response.body.pipeThrough(progressTransform);

  if (decompress) {
    // Decompress while writing (no resume for decompression)
    const gunzip = createGunzip();
    await pipeline(
      // @ts-ignore - Web streams vs Node streams
      readable,
      gunzip,
      writeStream
    );
  } else {
    // Write compressed
    await pipeline(
      // @ts-ignore - Web streams vs Node streams
      readable,
      writeStream
    );

    // Rename partial to final
    await rename(partialPath, filePath);
  }

  const duration = Date.now() - startTime;

  return {
    filePath,
    bytesDownloaded,
    duration,
    resumed,
    resumedBytes,
  };
}

/**
 * Format bytes as human readable string
 */
export function formatBytes(bytes: number): string {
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
 * Format duration as human readable string
 */
export function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds % 60}s`;
  }
  return `${seconds}s`;
}

/**
 * Get available dump dates from the index
 */
export async function getAvailableDumps(): Promise<string[]> {
  const response = await fetch(WIKIDATA_DUMPS.index);
  if (!response.ok) {
    throw new Error(`Failed to fetch dump index: ${response.status}`);
  }

  const html = await response.text();
  const datePattern = /href="(\d{8})\/"/g;
  const dates: string[] = [];

  let match;
  while ((match = datePattern.exec(html)) !== null) {
    dates.push(match[1]);
  }

  return dates.sort().reverse();
}

/**
 * Get URL for a specific dump date
 */
export function getDumpUrl(date: string, type: 'all' | 'lexemes' = 'all'): string {
  const filename = type === 'lexemes' ? 'wikidata-lexemes.json.gz' : 'wikidata-all.json.gz';
  return `https://dumps.wikimedia.org/wikidatawiki/entities/${date}/${filename}`;
}
