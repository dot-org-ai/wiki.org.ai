/**
 * Wikidata Claim Types
 * Based on the official Wikidata JSON format specification
 * @see https://www.mediawiki.org/wiki/Wikibase/DataModel/JSON
 */

import type { DataValue } from './value.js';

/**
 * Snak type - the atomic unit of Wikidata statements
 */
export type SnakType = 'value' | 'somevalue' | 'novalue';

/**
 * Snak - represents a property-value pair
 */
export interface Snak {
  snaktype: SnakType;
  property: string; // Property ID (e.g., "P31")
  hash?: string;
  datavalue?: DataValue; // Only present when snaktype is 'value'
  datatype?: DataType;
}

/**
 * Wikidata data types
 */
export type DataType =
  | 'commonsMedia'
  | 'external-id'
  | 'geo-shape'
  | 'globe-coordinate'
  | 'math'
  | 'monolingualtext'
  | 'musical-notation'
  | 'quantity'
  | 'string'
  | 'tabular-data'
  | 'time'
  | 'url'
  | 'wikibase-form'
  | 'wikibase-item'
  | 'wikibase-lexeme'
  | 'wikibase-property'
  | 'wikibase-sense';

/**
 * Snaks grouped by property ID
 */
export type SnakGroup = Record<string, Snak[]>;

/**
 * Reference - supporting evidence for a statement
 */
export interface Reference {
  hash: string;
  snaks: SnakGroup;
  'snaks-order': string[]; // Property IDs in display order
}

/**
 * Statement rank
 */
export type StatementRank = 'deprecated' | 'normal' | 'preferred';

/**
 * Qualifier - additional context for a statement
 */
export type Qualifiers = SnakGroup;

/**
 * Statement/Claim - an assertion about an entity
 */
export interface Statement {
  mainsnak: Snak;
  type: 'statement';
  id: string; // Statement GUID
  rank: StatementRank;
  qualifiers?: Qualifiers;
  'qualifiers-order'?: string[]; // Property IDs in display order
  references?: Reference[];
}

/**
 * Claims grouped by property ID
 */
export type Claims = Record<string, Statement[]>;

/**
 * Helper type for extracting statement value
 */
export type StatementValue<T extends DataValue = DataValue> = T extends { value: infer V } ? V : never;

/**
 * Simple claim representation (flattened for easier use)
 */
export interface SimpleClaim {
  property: string;
  value: DataValue | null;
  rank: StatementRank;
  qualifiers: Array<{
    property: string;
    value: DataValue | null;
  }>;
  references: Array<{
    property: string;
    value: DataValue | null;
  }[]>;
}

/**
 * Get all statements for a property
 */
export function getStatements(claims: Claims, property: string): Statement[] {
  return claims[property] ?? [];
}

/**
 * Get the best (preferred or normal) statements for a property
 */
export function getBestStatements(claims: Claims, property: string): Statement[] {
  const statements = getStatements(claims, property);
  const preferred = statements.filter((s) => s.rank === 'preferred');
  if (preferred.length > 0) {
    return preferred;
  }
  return statements.filter((s) => s.rank === 'normal');
}

/**
 * Get the first best statement value for a property
 */
export function getStatementValue(claims: Claims, property: string): DataValue | null {
  const statements = getBestStatements(claims, property);
  if (statements.length === 0) {
    return null;
  }
  const mainsnak = statements[0].mainsnak;
  if (mainsnak.snaktype !== 'value' || !mainsnak.datavalue) {
    return null;
  }
  return mainsnak.datavalue;
}

/**
 * Check if a claim has a specific value
 */
export function hasClaimValue(claims: Claims, property: string, entityId: string): boolean {
  const statements = getStatements(claims, property);
  return statements.some((statement) => {
    const { mainsnak } = statement;
    if (mainsnak.snaktype !== 'value' || !mainsnak.datavalue) {
      return false;
    }
    if (mainsnak.datavalue.type === 'wikibase-entityid') {
      return mainsnak.datavalue.value.id === entityId;
    }
    return false;
  });
}

/**
 * Get all entity IDs referenced in claims
 */
export function getReferencedEntityIds(claims: Claims): string[] {
  const ids = new Set<string>();

  for (const statements of Object.values(claims)) {
    for (const statement of statements) {
      // Check mainsnak
      if (statement.mainsnak.datavalue?.type === 'wikibase-entityid') {
        ids.add(statement.mainsnak.datavalue.value.id);
      }

      // Check qualifiers
      if (statement.qualifiers) {
        for (const snaks of Object.values(statement.qualifiers)) {
          for (const snak of snaks) {
            if (snak.datavalue?.type === 'wikibase-entityid') {
              ids.add(snak.datavalue.value.id);
            }
          }
        }
      }

      // Check references
      if (statement.references) {
        for (const reference of statement.references) {
          for (const snaks of Object.values(reference.snaks)) {
            for (const snak of snaks) {
              if (snak.datavalue?.type === 'wikibase-entityid') {
                ids.add(snak.datavalue.value.id);
              }
            }
          }
        }
      }
    }
  }

  return Array.from(ids);
}
