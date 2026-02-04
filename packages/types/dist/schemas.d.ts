/**
 * Zod validation schemas for Wikidata API responses
 *
 * These schemas provide runtime validation for external JSON data
 * parsed from Wikidata APIs to ensure type safety.
 */
import { z } from 'zod';
export declare const StringValueSchema: any;
export declare const MonolingualTextValueSchema: any;
export declare const WikibaseEntityIdValueSchema: any;
export declare const GlobeCoordinateValueSchema: any;
export declare const QuantityValueSchema: any;
export declare const TimeValueSchema: any;
export declare const ExternalIdValueSchema: any;
export declare const UrlValueSchema: any;
export declare const CommonsMediaValueSchema: any;
export declare const GeoShapeValueSchema: any;
export declare const TabularDataValueSchema: any;
export declare const MathValueSchema: any;
export declare const MusicalNotationValueSchema: any;
export declare const WikibaseLexemeIdValueSchema: any;
export declare const WikibaseFormIdValueSchema: any;
export declare const WikibaseSenseIdValueSchema: any;
export declare const DataValueSchema: any;
export declare const SnakTypeSchema: any;
export declare const DataTypeSchema: any;
export declare const SnakSchema: any;
export declare const SnakGroupSchema: any;
export declare const ReferenceSchema: any;
export declare const StatementRankSchema: any;
export declare const StatementSchema: any;
export declare const ClaimsSchema: any;
export declare const EntityTypeSchema: any;
export declare const MultilingualTextSchema: any;
export declare const TermRecordSchema: any;
export declare const AliasEntrySchema: any;
export declare const AliasRecordSchema: any;
export declare const SiteLinkSchema: any;
export declare const SiteLinkRecordSchema: any;
export declare const BaseEntitySchema: any;
export declare const LexemeFormSchema: any;
export declare const LexemeSenseSchema: any;
export declare const ItemSchema: any;
export declare const PropertySchema: any;
export declare const LexemeSchema: any;
export declare const WikidataEntitySchema: any;
/**
 * Search result item from Wikidata API
 */
export declare const SearchResultItemSchema: any;
/**
 * Search response from Wikidata wbsearchentities API
 */
export declare const SearchResponseSchema: any;
/**
 * Get entities response from Wikidata wbgetentities API
 */
export declare const GetEntitiesResponseSchema: any;
/**
 * Generic API error response
 */
export declare const ApiErrorSchema: any;
/**
 * Generic API response wrapper
 */
export declare const ApiResponseSchema: any;
export type DataValueZ = z.infer<typeof DataValueSchema>;
export type SnakZ = z.infer<typeof SnakSchema>;
export type StatementZ = z.infer<typeof StatementSchema>;
export type ClaimsZ = z.infer<typeof ClaimsSchema>;
export type WikidataEntityZ = z.infer<typeof WikidataEntitySchema>;
export type ItemZ = z.infer<typeof ItemSchema>;
export type PropertyZ = z.infer<typeof PropertySchema>;
export type LexemeZ = z.infer<typeof LexemeSchema>;
export type SearchResultItemZ = z.infer<typeof SearchResultItemSchema>;
export type SearchResponseZ = z.infer<typeof SearchResponseSchema>;
export type GetEntitiesResponseZ = z.infer<typeof GetEntitiesResponseSchema>;
export type ApiErrorZ = z.infer<typeof ApiErrorSchema>;
export type ApiResponseZ = z.infer<typeof ApiResponseSchema>;
/**
 * Parse and validate a Wikidata entity
 * @throws {z.ZodError} if validation fails
 */
export declare function parseWikidataEntity(data: unknown): WikidataEntityZ;
/**
 * Safely parse a Wikidata entity, returning null on failure
 */
export declare function safeParseWikidataEntity(data: unknown): WikidataEntityZ | null;
/**
 * Parse and validate a search response
 * @throws {z.ZodError} if validation fails
 */
export declare function parseSearchResponse(data: unknown): SearchResponseZ;
/**
 * Safely parse a search response, returning null on failure
 */
export declare function safeParseSearchResponse(data: unknown): SearchResponseZ | null;
/**
 * Parse and validate a get entities response
 * @throws {z.ZodError} if validation fails
 */
export declare function parseGetEntitiesResponse(data: unknown): GetEntitiesResponseZ;
/**
 * Safely parse a get entities response, returning null on failure
 */
export declare function safeParseGetEntitiesResponse(data: unknown): GetEntitiesResponseZ | null;
/**
 * Parse and validate an API response
 * @throws {z.ZodError} if validation fails
 */
export declare function parseApiResponse(data: unknown): ApiResponseZ;
/**
 * Safely parse an API response, returning null on failure
 */
export declare function safeParseApiResponse(data: unknown): ApiResponseZ | null;
/**
 * Parse and validate an Item entity
 * @throws {z.ZodError} if validation fails
 */
export declare function parseItem(data: unknown): ItemZ;
/**
 * Safely parse an Item entity, returning null on failure
 */
export declare function safeParseItem(data: unknown): ItemZ | null;
/**
 * Parse and validate a Property entity
 * @throws {z.ZodError} if validation fails
 */
export declare function parseProperty(data: unknown): PropertyZ;
/**
 * Safely parse a Property entity, returning null on failure
 */
export declare function safeParseProperty(data: unknown): PropertyZ | null;
/**
 * Parse and validate a data value
 * @throws {z.ZodError} if validation fails
 */
export declare function parseDataValue(data: unknown): DataValueZ;
/**
 * Safely parse a data value, returning null on failure
 */
export declare function safeParseDataValue(data: unknown): DataValueZ | null;
//# sourceMappingURL=schemas.d.ts.map