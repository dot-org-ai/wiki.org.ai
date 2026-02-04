/**
 * Wikidata dump download utilities
 * Supports resume for large downloads (~100GB)
 */
/**
 * Wikidata dump URLs
 */
export declare const WIKIDATA_DUMPS: {
    /** Latest complete JSON dump */
    readonly latestAll: "https://dumps.wikimedia.org/wikidatawiki/entities/latest-all.json.gz";
    /** Latest lexemes JSON dump */
    readonly latestLexemes: "https://dumps.wikimedia.org/wikidatawiki/entities/latest-lexemes.json.gz";
    /** Dump index page */
    readonly index: "https://dumps.wikimedia.org/wikidatawiki/entities/";
};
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
export declare function downloadDump(url: string, options: DownloadOptions): Promise<DownloadResult>;
/**
 * Format bytes as human readable string
 */
export declare function formatBytes(bytes: number): string;
/**
 * Format duration as human readable string
 */
export declare function formatDuration(ms: number): string;
/**
 * Get available dump dates from the index
 */
export declare function getAvailableDumps(): Promise<string[]>;
/**
 * Get URL for a specific dump date
 */
export declare function getDumpUrl(date: string, type?: 'all' | 'lexemes'): string;
//# sourceMappingURL=download.d.ts.map