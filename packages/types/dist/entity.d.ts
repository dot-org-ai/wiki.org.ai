/**
 * Wikidata Entity Types
 * Based on the official Wikidata JSON format specification
 * @see https://www.mediawiki.org/wiki/Wikibase/DataModel/JSON
 */
import type { Claims } from './claim.js';
/**
 * Entity type discriminator
 */
export type EntityType = 'item' | 'property' | 'lexeme';
/**
 * Multilingual text - labels, descriptions, etc.
 */
export interface MultilingualText {
    language: string;
    value: string;
}
/**
 * Term (label/description) with language
 */
export type TermRecord = Record<string, MultilingualText>;
/**
 * Alias list per language
 */
export interface AliasEntry {
    language: string;
    value: string;
}
export type AliasRecord = Record<string, AliasEntry[]>;
/**
 * Sitelink - link to Wikipedia/Wikimedia projects
 */
export interface SiteLink {
    site: string;
    title: string;
    badges: string[];
    url?: string;
}
export type SiteLinkRecord = Record<string, SiteLink>;
/**
 * Base entity interface
 */
export interface BaseEntity {
    type: EntityType;
    id: string;
    labels: TermRecord;
    descriptions: TermRecord;
    aliases: AliasRecord;
    claims: Claims;
    lastrevid?: number;
    modified?: string;
}
/**
 * Item entity (Q-prefixed)
 */
export interface Item extends BaseEntity {
    type: 'item';
    sitelinks: SiteLinkRecord;
}
/**
 * Property entity (P-prefixed)
 */
export interface Property extends BaseEntity {
    type: 'property';
    datatype: string;
}
/**
 * Lexeme entity (L-prefixed)
 */
export interface Lexeme extends BaseEntity {
    type: 'lexeme';
    lexicalCategory: string;
    language: string;
    forms: LexemeForm[];
    senses: LexemeSense[];
}
/**
 * Lexeme form
 */
export interface LexemeForm {
    id: string;
    representations: TermRecord;
    grammaticalFeatures: string[];
    claims: Claims;
}
/**
 * Lexeme sense
 */
export interface LexemeSense {
    id: string;
    glosses: TermRecord;
    claims: Claims;
}
/**
 * Union of all entity types
 */
export type WikidataEntity = Item | Property | Lexeme;
/**
 * Entity ID patterns
 */
export declare const ENTITY_ID_PATTERNS: {
    readonly item: RegExp;
    readonly property: RegExp;
    readonly lexeme: RegExp;
    readonly form: RegExp;
    readonly sense: RegExp;
};
/**
 * Check if a string is a valid entity ID
 */
export declare function isValidEntityId(id: string): boolean;
/**
 * Check if a string is an item ID
 */
export declare function isItemId(id: string): boolean;
/**
 * Check if a string is a property ID
 */
export declare function isPropertyId(id: string): boolean;
/**
 * Check if a string is a lexeme ID
 */
export declare function isLexemeId(id: string): boolean;
/**
 * Get the entity type from an ID
 */
export declare function getEntityType(id: string): EntityType | null;
/**
 * Extract the numeric part of an entity ID
 */
export declare function getNumericId(id: string): number | null;
/**
 * Type guard for Item
 */
export declare function isItem(entity: WikidataEntity): entity is Item;
/**
 * Type guard for Property
 */
export declare function isProperty(entity: WikidataEntity): entity is Property;
/**
 * Type guard for Lexeme
 */
export declare function isLexeme(entity: WikidataEntity): entity is Lexeme;
/**
 * Get label in a specific language with fallback
 */
export declare function getLabel(entity: WikidataEntity, language: string, fallback?: string): string | null;
/**
 * Get description in a specific language with fallback
 */
export declare function getDescription(entity: WikidataEntity, language: string, fallback?: string): string | null;
/**
 * Get aliases in a specific language
 */
export declare function getAliases(entity: WikidataEntity, language: string): string[];
/**
 * Get Wikipedia URL for an item
 */
export declare function getWikipediaUrl(item: Item, language: string): string | null;
/**
 * Common Wikidata property IDs
 */
export declare const CommonProperties: {
    readonly instanceOf: "P31";
    readonly subclassOf: "P279";
    readonly partOf: "P361";
    readonly hasPart: "P527";
    readonly country: "P17";
    readonly locatedIn: "P131";
    readonly coordinate: "P625";
    readonly image: "P18";
    readonly logo: "P154";
    readonly dateOfBirth: "P569";
    readonly dateOfDeath: "P570";
    readonly startTime: "P580";
    readonly endTime: "P582";
    readonly pointInTime: "P585";
    readonly occupation: "P106";
    readonly employer: "P108";
    readonly educatedAt: "P69";
    readonly memberOf: "P463";
    readonly website: "P856";
    readonly population: "P1082";
    readonly areaTotal: "P2046";
    readonly elevation: "P2044";
};
/**
 * Common Wikidata item IDs
 */
export declare const CommonItems: {
    readonly human: "Q5";
    readonly male: "Q6581097";
    readonly female: "Q6581072";
    readonly country: "Q6256";
    readonly city: "Q515";
    readonly company: "Q4830453";
    readonly organization: "Q43229";
    readonly film: "Q11424";
    readonly book: "Q571";
    readonly album: "Q482994";
    readonly song: "Q7366";
    readonly university: "Q3918";
    readonly planet: "Q634";
    readonly star: "Q523";
};
//# sourceMappingURL=entity.d.ts.map