/**
 * File manifest generation for Cloudflare Workers
 * Generates manifest.json describing all partition files
 */
import type { FileManifest, PartitionName } from './types.js';
/**
 * Scan a directory for data files and generate manifest
 */
export declare function generateManifest(outputDir: string, version: string): Promise<FileManifest>;
/**
 * Write manifest to disk
 */
export declare function writeManifest(manifest: FileManifest, outputDir: string): Promise<string>;
/**
 * Load manifest from disk
 */
export declare function loadManifest(outputDir: string): Promise<FileManifest | null>;
/**
 * Format manifest as human-readable report
 */
export declare function formatManifestReport(manifest: FileManifest): string;
/**
 * Validate manifest against actual files
 */
export declare function validateManifest(manifest: FileManifest, outputDir: string): Promise<{
    valid: boolean;
    errors: string[];
}>;
/**
 * Get files for a specific partition from manifest
 */
export declare function getPartitionFiles(manifest: FileManifest, partition: PartitionName): string[];
/**
 * Get files containing entities within an ID range
 */
export declare function getFilesForIdRange(manifest: FileManifest, partition: PartitionName, minId: number, maxId: number): string[];
/**
 * Get total count for a partition
 */
export declare function getPartitionCount(manifest: FileManifest, partition: PartitionName): number;
/**
 * Get partition containing the most entities
 */
export declare function getLargestPartition(manifest: FileManifest): {
    name: PartitionName;
    count: number;
};
//# sourceMappingURL=manifest.d.ts.map