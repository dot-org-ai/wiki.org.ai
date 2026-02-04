/**
 * Relationship Index Query
 * Provides efficient forward and reverse relationship lookups
 */

import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { getNumericId } from '@wiki.org.ai/types';
import {
  type RelationshipManifest,
  type PropertyIndexManifest,
  type ForwardRelation,
  type ReverseRelation,
  type ForwardQueryOptions,
  type ReverseQueryOptions,
  type RelationQueryResult,
  PROPERTY_CONFIG_MAP,
  decodeRank,
} from './types.js';

// =============================================================================
// Query Interface
// =============================================================================

/**
 * Relationship index query interface
 */
export class RelationshipQuery {
  private indexDir: string;
  private manifest: RelationshipManifest | null = null;

  constructor(indexDir: string) {
    this.indexDir = indexDir;
  }

  /**
   * Initialize by loading manifest
   */
  async init(): Promise<void> {
    this.manifest = await this.loadManifest();
  }

  /**
   * Load the index manifest
   */
  private async loadManifest(): Promise<RelationshipManifest> {
    const manifestPath = join(this.indexDir, 'manifest.json');
    if (!existsSync(manifestPath)) {
      throw new Error(`Manifest not found at ${manifestPath}`);
    }
    const content = await readFile(manifestPath, 'utf-8');
    return JSON.parse(content) as RelationshipManifest;
  }

  /**
   * Ensure manifest is loaded
   */
  private ensureManifest(): RelationshipManifest {
    if (!this.manifest) {
      throw new Error('Query not initialized. Call init() first.');
    }
    return this.manifest;
  }

  // ===========================================================================
  // Forward Queries
  // ===========================================================================

  /**
   * Forward query: Get objects for a subject
   * Example: "What is Q42 an instance of?" (P31)
   */
  async queryForward(options: ForwardQueryOptions): Promise<RelationQueryResult> {
    const manifest = this.ensureManifest();
    const { subject, property, includeDeprecated = false, preferredOnly = false } = options;

    // Validate property
    const propManifest = manifest.properties[property];
    if (!propManifest) {
      return { entities: [], totalCount: 0, hasMore: false };
    }

    // Get numeric subject ID
    const subjectNumeric = getNumericId(subject);
    if (subjectNumeric === null) {
      return { entities: [], totalCount: 0, hasMore: false };
    }

    // Find the appropriate partition file
    const propConfig = PROPERTY_CONFIG_MAP.get(property);
    if (!propConfig) {
      return { entities: [], totalCount: 0, hasMore: false };
    }

    const partitionIndex = Math.floor(subjectNumeric / propConfig.forwardPartitionSize);
    const partitionFile = propManifest.forward.files.find(
      f => f.startQid <= subjectNumeric && f.endQid >= subjectNumeric
    );

    if (!partitionFile) {
      return { entities: [], totalCount: 0, hasMore: false };
    }

    // Load partition and filter
    const relations = await this.loadForwardPartition(property, partitionFile.file);
    const filtered = relations.filter(r => {
      if (r.subject !== subjectNumeric) return false;
      if (!includeDeprecated && r.rank === 'd') return false;
      return true;
    });

    // Apply preferredOnly filter
    let results = filtered;
    if (preferredOnly) {
      const preferred = filtered.filter(r => r.rank === 'p');
      if (preferred.length > 0) {
        results = preferred;
      } else {
        results = filtered.filter(r => r.rank === 'n');
      }
    }

    const entities = results.map(r => `Q${r.object}`);

    return {
      entities,
      totalCount: entities.length,
      hasMore: false,
    };
  }

  /**
   * Load a forward partition file
   */
  private async loadForwardPartition(property: string, fileName: string): Promise<ForwardRelation[]> {
    // Try NDJSON first, then Parquet
    const ndjsonPath = join(this.indexDir, 'forward', property, fileName.replace('.parquet', '.ndjson'));
    const parquetPath = join(this.indexDir, 'forward', property, fileName);

    let filePath = ndjsonPath;
    if (!existsSync(ndjsonPath) && existsSync(parquetPath)) {
      // TODO: Add Parquet reading support
      throw new Error('Parquet reading not yet implemented');
    }

    if (!existsSync(filePath)) {
      return [];
    }

    const content = await readFile(filePath, 'utf-8');
    return content
      .split('\n')
      .filter(line => line.trim())
      .map(line => JSON.parse(line) as ForwardRelation);
  }

  // ===========================================================================
  // Reverse Queries
  // ===========================================================================

  /**
   * Reverse query: Get subjects for an object
   * Example: "What items are instances of Q5?" (P31)
   */
  async queryReverse(options: ReverseQueryOptions): Promise<RelationQueryResult> {
    const manifest = this.ensureManifest();
    const { object, property, limit = 100, offset = 0, includeDeprecated = false } = options;

    // Validate property
    const propManifest = manifest.properties[property];
    if (!propManifest) {
      return { entities: [], totalCount: 0, hasMore: false };
    }

    // Get numeric object ID
    const objectNumeric = getNumericId(object);
    if (objectNumeric === null) {
      return { entities: [], totalCount: 0, hasMore: false };
    }

    // Check if there's a dedicated file for this object
    const objectFile = propManifest.reverse.objectFiles.find(
      f => f.objectQid === object
    );

    let relations: ReverseRelation[];
    let totalCount: number;

    if (objectFile) {
      // Load dedicated file
      relations = await this.loadReverseObjectFile(property, objectFile.file);
      totalCount = objectFile.count;
    } else {
      // Search in overflow file
      const overflowResult = await this.searchOverflow(property, objectNumeric);
      relations = overflowResult.relations;
      totalCount = overflowResult.count;
    }

    // Filter by rank
    if (!includeDeprecated) {
      relations = relations.filter(r => r.rank !== 'd');
    }

    // Apply pagination
    const paginatedRelations = relations.slice(offset, offset + limit);
    const entities = paginatedRelations.map(r => `Q${r.subject}`);

    return {
      entities,
      totalCount: relations.length,
      hasMore: offset + limit < relations.length,
    };
  }

  /**
   * Load a reverse object file
   */
  private async loadReverseObjectFile(property: string, fileName: string): Promise<ReverseRelation[]> {
    // Try NDJSON first, then Parquet
    const ndjsonPath = join(this.indexDir, 'reverse', property, fileName.replace('.parquet', '.ndjson'));
    const parquetPath = join(this.indexDir, 'reverse', property, fileName);

    let filePath = ndjsonPath;
    if (!existsSync(ndjsonPath) && existsSync(parquetPath)) {
      // TODO: Add Parquet reading support
      throw new Error('Parquet reading not yet implemented');
    }

    if (!existsSync(filePath)) {
      return [];
    }

    const content = await readFile(filePath, 'utf-8');
    return content
      .split('\n')
      .filter(line => line.trim())
      .map(line => JSON.parse(line) as ReverseRelation);
  }

  /**
   * Search for an object in the overflow file
   */
  private async searchOverflow(
    property: string,
    objectNumeric: number
  ): Promise<{ relations: ReverseRelation[]; count: number }> {
    const overflowPath = join(this.indexDir, 'reverse', property, '_overflow.ndjson');

    if (!existsSync(overflowPath)) {
      return { relations: [], count: 0 };
    }

    const content = await readFile(overflowPath, 'utf-8');
    const lines = content.split('\n').filter(line => line.trim());

    for (const line of lines) {
      const entry = JSON.parse(line) as { object: number; subjects: ReverseRelation[] };
      if (entry.object === objectNumeric) {
        return { relations: entry.subjects, count: entry.subjects.length };
      }
    }

    return { relations: [], count: 0 };
  }

  // ===========================================================================
  // Count Queries
  // ===========================================================================

  /**
   * Get count of subjects for an object
   * Example: "How many items are instances of Q5?"
   */
  async countSubjects(property: string, object: string): Promise<number> {
    const manifest = this.ensureManifest();
    const propManifest = manifest.properties[property];
    if (!propManifest) return 0;

    // Check dedicated file
    const objectFile = propManifest.reverse.objectFiles.find(
      f => f.objectQid === object
    );

    if (objectFile) {
      return objectFile.count;
    }

    // Search overflow
    const objectNumeric = getNumericId(object);
    if (objectNumeric === null) return 0;

    const overflowResult = await this.searchOverflow(property, objectNumeric);
    return overflowResult.count;
  }

  /**
   * Get count of objects for a subject
   * Example: "How many types does Q42 have?"
   */
  async countObjects(property: string, subject: string): Promise<number> {
    const result = await this.queryForward({ subject, property });
    return result.totalCount;
  }

  // ===========================================================================
  // Existence Checks
  // ===========================================================================

  /**
   * Check if a specific relation exists
   */
  async hasRelation(subject: string, property: string, object: string): Promise<boolean> {
    const result = await this.queryForward({ subject, property });
    return result.entities.includes(object);
  }

  /**
   * Check if a subject has any relations for a property
   */
  async hasProperty(subject: string, property: string): Promise<boolean> {
    const count = await this.countObjects(property, subject);
    return count > 0;
  }

  // ===========================================================================
  // Metadata Queries
  // ===========================================================================

  /**
   * Get list of indexed properties
   */
  getIndexedProperties(): string[] {
    const manifest = this.ensureManifest();
    return Object.keys(manifest.properties);
  }

  /**
   * Get property manifest
   */
  getPropertyManifest(property: string): PropertyIndexManifest | undefined {
    const manifest = this.ensureManifest();
    return manifest.properties[property];
  }

  /**
   * Get popular objects for a property (those with dedicated files)
   */
  getPopularObjects(property: string): Array<{ qid: string; count: number }> {
    const propManifest = this.getPropertyManifest(property);
    if (!propManifest) return [];

    return propManifest.reverse.objectFiles.map(f => ({
      qid: f.objectQid,
      count: f.count,
    }));
  }

  /**
   * Get index statistics
   */
  getStatistics(): {
    totalRelations: number;
    totalFiles: number;
    totalSizeBytes: number;
    propertyCounts: Record<string, number>;
  } {
    const manifest = this.ensureManifest();
    const propertyCounts: Record<string, number> = {};

    for (const [propId, propManifest] of Object.entries(manifest.properties)) {
      propertyCounts[propId] = propManifest.totalRelations;
    }

    return {
      totalRelations: manifest.totalRelations,
      totalFiles: manifest.totalFiles,
      totalSizeBytes: manifest.totalSizeBytes,
      propertyCounts,
    };
  }
}

// =============================================================================
// Convenience Functions
// =============================================================================

/**
 * Create a query instance and initialize it
 */
export async function createQuery(indexDir: string): Promise<RelationshipQuery> {
  const query = new RelationshipQuery(indexDir);
  await query.init();
  return query;
}

/**
 * Quick forward query without creating a persistent query instance
 */
export async function quickForward(
  indexDir: string,
  subject: string,
  property: string
): Promise<string[]> {
  const query = await createQuery(indexDir);
  const result = await query.queryForward({ subject, property });
  return result.entities;
}

/**
 * Quick reverse query without creating a persistent query instance
 */
export async function quickReverse(
  indexDir: string,
  object: string,
  property: string,
  limit = 100
): Promise<string[]> {
  const query = await createQuery(indexDir);
  const result = await query.queryReverse({ object, property, limit });
  return result.entities;
}

// =============================================================================
// Specialized Query Functions
// =============================================================================

/**
 * Get the types (P31) of an entity
 */
export async function getInstanceOf(indexDir: string, qid: string): Promise<string[]> {
  return quickForward(indexDir, qid, 'P31');
}

/**
 * Get all instances of a type
 */
export async function getInstancesOf(
  indexDir: string,
  typeQid: string,
  limit = 1000
): Promise<string[]> {
  return quickReverse(indexDir, typeQid, 'P31', limit);
}

/**
 * Get the parent classes (P279) of a class
 */
export async function getSubclassOf(indexDir: string, classQid: string): Promise<string[]> {
  return quickForward(indexDir, classQid, 'P279');
}

/**
 * Get all subclasses of a class
 */
export async function getSubclassesOf(
  indexDir: string,
  classQid: string,
  limit = 1000
): Promise<string[]> {
  return quickReverse(indexDir, classQid, 'P279', limit);
}

/**
 * Get the country (P17) of an entity
 */
export async function getCountry(indexDir: string, qid: string): Promise<string | null> {
  const countries = await quickForward(indexDir, qid, 'P17');
  return countries[0] ?? null;
}

/**
 * Get all entities in a country
 */
export async function getEntitiesInCountry(
  indexDir: string,
  countryQid: string,
  limit = 1000
): Promise<string[]> {
  return quickReverse(indexDir, countryQid, 'P17', limit);
}

/**
 * Get the administrative location (P131) of an entity
 */
export async function getLocatedIn(indexDir: string, qid: string): Promise<string[]> {
  return quickForward(indexDir, qid, 'P131');
}

/**
 * Get the "part of" (P361) relationships
 */
export async function getPartOf(indexDir: string, qid: string): Promise<string[]> {
  return quickForward(indexDir, qid, 'P361');
}

/**
 * Get the "has part" (P527) relationships
 */
export async function getHasParts(indexDir: string, qid: string): Promise<string[]> {
  return quickForward(indexDir, qid, 'P527');
}

/**
 * Get family relationships
 */
export async function getFamilyRelations(
  indexDir: string,
  qid: string
): Promise<{
  father: string | null;
  mother: string | null;
  children: string[];
  spouses: string[];
}> {
  const query = await createQuery(indexDir);

  const [fatherResult, motherResult, childrenResult, spousesResult] = await Promise.all([
    query.queryForward({ subject: qid, property: 'P22' }),
    query.queryForward({ subject: qid, property: 'P25' }),
    query.queryForward({ subject: qid, property: 'P40' }),
    query.queryForward({ subject: qid, property: 'P26' }),
  ]);

  return {
    father: fatherResult.entities[0] ?? null,
    mother: motherResult.entities[0] ?? null,
    children: childrenResult.entities,
    spouses: spousesResult.entities,
  };
}

/**
 * Get temporal sequence (P155/P156)
 */
export async function getSequence(
  indexDir: string,
  qid: string
): Promise<{
  follows: string | null;
  followedBy: string | null;
}> {
  const query = await createQuery(indexDir);

  const [followsResult, followedByResult] = await Promise.all([
    query.queryForward({ subject: qid, property: 'P155' }),
    query.queryForward({ subject: qid, property: 'P156' }),
  ]);

  return {
    follows: followsResult.entities[0] ?? null,
    followedBy: followedByResult.entities[0] ?? null,
  };
}

// =============================================================================
// Export
// =============================================================================

export { RelationshipQuery as default };
