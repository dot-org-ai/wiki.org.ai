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
    property: string;
    hash?: string;
    datavalue?: DataValue;
    datatype?: DataType;
}
/**
 * Wikidata data types
 */
export type DataType = 'commonsMedia' | 'external-id' | 'geo-shape' | 'globe-coordinate' | 'math' | 'monolingualtext' | 'musical-notation' | 'quantity' | 'string' | 'tabular-data' | 'time' | 'url' | 'wikibase-form' | 'wikibase-item' | 'wikibase-lexeme' | 'wikibase-property' | 'wikibase-sense';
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
    'snaks-order': string[];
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
    id: string;
    rank: StatementRank;
    qualifiers?: Qualifiers;
    'qualifiers-order'?: string[];
    references?: Reference[];
}
/**
 * Claims grouped by property ID
 */
export type Claims = Record<string, Statement[]>;
/**
 * Helper type for extracting statement value
 */
export type StatementValue<T extends DataValue = DataValue> = T extends {
    value: infer V;
} ? V : never;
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
export declare function getStatements(claims: Claims, property: string): Statement[];
/**
 * Get the best (preferred or normal) statements for a property
 */
export declare function getBestStatements(claims: Claims, property: string): Statement[];
/**
 * Get the first best statement value for a property
 */
export declare function getStatementValue(claims: Claims, property: string): DataValue | null;
/**
 * Check if a claim has a specific value
 */
export declare function hasClaimValue(claims: Claims, property: string, entityId: string): boolean;
/**
 * Get all entity IDs referenced in claims
 */
export declare function getReferencedEntityIds(claims: Claims): string[];
//# sourceMappingURL=claim.d.ts.map