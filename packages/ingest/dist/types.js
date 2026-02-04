/**
 * Type definitions for Wikidata partitioned loader
 * Optimized for Cloudflare Workers with ~25MB file size limit
 */
/**
 * Partition configuration with Q-IDs that belong to each partition
 */
export const PARTITION_CONFIG = {
    scholarly: {
        types: ['Q13442814'], // Scientific article
        estimatedCount: 45_000_000,
        subPartitionSize: 1_000_000, // 1M items per sub-partition
    },
    humans: {
        types: ['Q5'], // Human
        estimatedCount: 12_500_000,
        subPartitionSize: 500_000, // 500K items per sub-partition
    },
    taxons: {
        types: ['Q16521'], // Taxon
        estimatedCount: 3_800_000,
        subPartitionSize: 500_000,
    },
    places: {
        types: [
            'Q515', // City
            'Q6256', // Country
            'Q7275', // State
            'Q3624078', // Sovereign state
            'Q5107', // Continent
            'Q8502', // Mountain
            'Q4022', // River
            'Q23397', // Lake
            'Q23442', // Island
            'Q486972', // Human settlement
            'Q532', // Village
            'Q3957', // Town
            'Q15284', // Municipality
            'Q35657', // U.S. state
            'Q10864048', // First-level administrative division
        ],
        estimatedCount: 10_000_000,
        subPartitionSize: 500_000,
    },
    astronomical: {
        types: [
            'Q523', // Star
            'Q3863', // Asteroid
            'Q634', // Planet
            'Q2247863', // Astronomical object
            'Q318', // Galaxy
            'Q67206691', // Asteroid
            'Q17444909', // Minor planet
        ],
        estimatedCount: 8_400_000,
        subPartitionSize: 500_000,
    },
    organizations: {
        types: [
            'Q43229', // Organization
            'Q4830453', // Business
            'Q3918', // University
            'Q327333', // Government agency
            'Q163740', // Non-profit organization
            'Q7278', // Political party
            'Q476028', // Company
        ],
        estimatedCount: 5_000_000,
        subPartitionSize: 500_000,
    },
    works: {
        types: [
            'Q11424', // Film
            'Q571', // Book
            'Q482994', // Album
            'Q7366', // Song
            'Q7889', // Video game
            'Q5398426', // TV series
            'Q7725634', // Literary work
            'Q47461344', // Written work
            'Q215380', // Musical group (close to works)
            'Q483394', // Genre
        ],
        estimatedCount: 8_000_000,
        subPartitionSize: 500_000,
    },
    general: {
        types: [], // Catch-all
        estimatedCount: 30_000_000,
        subPartitionSize: 500_000,
    },
};
/**
 * Reverse lookup: Q-ID to partition name
 */
export const TYPE_TO_PARTITION = new Map();
for (const [partition, config] of Object.entries(PARTITION_CONFIG)) {
    for (const typeId of config.types) {
        TYPE_TO_PARTITION.set(typeId, partition);
    }
}
/**
 * Get partition name for an entity based on its P31 (instance of) values
 */
export function getPartitionForEntity(entity) {
    if (entity.type !== 'item') {
        return 'general';
    }
    const p31Claims = entity.claims['P31'];
    if (!p31Claims || p31Claims.length === 0) {
        return 'general';
    }
    // Check each P31 value
    for (const claim of p31Claims) {
        const datavalue = claim.mainsnak.datavalue;
        if (!datavalue || datavalue.type !== 'wikibase-entityid') {
            continue;
        }
        const typeId = datavalue.value.id;
        const partition = TYPE_TO_PARTITION.get(typeId);
        if (partition) {
            return partition;
        }
    }
    return 'general';
}
/**
 * Default loader configuration
 */
export const DEFAULT_LOADER_CONFIG = {
    maxFileSizeBytes: 25 * 1024 * 1024, // 25MB
    batchSize: 10_000,
    skipLexemes: true,
    verbose: false,
};
//# sourceMappingURL=types.js.map