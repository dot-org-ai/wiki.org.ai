/**
 * Zod validation schemas for Wikidata API responses
 *
 * These schemas provide runtime validation for external JSON data
 * parsed from Wikidata APIs to ensure type safety.
 */

import { z } from 'zod';

// ============================================================================
// Data Value Schemas
// ============================================================================

export const StringValueSchema = z.object({
  type: z.literal('string'),
  value: z.string(),
});

export const MonolingualTextValueSchema = z.object({
  type: z.literal('monolingualtext'),
  value: z.object({
    text: z.string(),
    language: z.string(),
  }),
});

export const WikibaseEntityIdValueSchema = z.object({
  type: z.literal('wikibase-entityid'),
  value: z.object({
    'entity-type': z.enum(['item', 'property', 'lexeme', 'form', 'sense']),
    'numeric-id': z.number(),
    id: z.string(),
  }),
});

export const GlobeCoordinateValueSchema = z.object({
  type: z.literal('globecoordinate'),
  value: z.object({
    latitude: z.number(),
    longitude: z.number(),
    altitude: z.number().nullable(),
    precision: z.number().nullable(),
    globe: z.string(),
  }),
});

export const QuantityValueSchema = z.object({
  type: z.literal('quantity'),
  value: z.object({
    amount: z.string(),
    unit: z.string(),
    upperBound: z.string().optional(),
    lowerBound: z.string().optional(),
  }),
});

export const TimeValueSchema = z.object({
  type: z.literal('time'),
  value: z.object({
    time: z.string(),
    timezone: z.number(),
    before: z.number(),
    after: z.number(),
    precision: z.number(),
    calendarmodel: z.string(),
  }),
});

export const ExternalIdValueSchema = z.object({
  type: z.literal('external-id'),
  value: z.string(),
});

export const UrlValueSchema = z.object({
  type: z.literal('url'),
  value: z.string(),
});

export const CommonsMediaValueSchema = z.object({
  type: z.literal('commonsMedia'),
  value: z.string(),
});

export const GeoShapeValueSchema = z.object({
  type: z.literal('geo-shape'),
  value: z.string(),
});

export const TabularDataValueSchema = z.object({
  type: z.literal('tabular-data'),
  value: z.string(),
});

export const MathValueSchema = z.object({
  type: z.literal('math'),
  value: z.string(),
});

export const MusicalNotationValueSchema = z.object({
  type: z.literal('musical-notation'),
  value: z.string(),
});

export const WikibaseLexemeIdValueSchema = z.object({
  type: z.literal('wikibase-lexeme'),
  value: z.object({
    'entity-type': z.literal('lexeme'),
    'numeric-id': z.number(),
    id: z.string(),
  }),
});

export const WikibaseFormIdValueSchema = z.object({
  type: z.literal('wikibase-form'),
  value: z.object({
    'entity-type': z.literal('form'),
    id: z.string(),
  }),
});

export const WikibaseSenseIdValueSchema = z.object({
  type: z.literal('wikibase-sense'),
  value: z.object({
    'entity-type': z.literal('sense'),
    id: z.string(),
  }),
});

export const DataValueSchema = z.discriminatedUnion('type', [
  StringValueSchema,
  MonolingualTextValueSchema,
  WikibaseEntityIdValueSchema,
  GlobeCoordinateValueSchema,
  QuantityValueSchema,
  TimeValueSchema,
  ExternalIdValueSchema,
  UrlValueSchema,
  CommonsMediaValueSchema,
  GeoShapeValueSchema,
  TabularDataValueSchema,
  MathValueSchema,
  MusicalNotationValueSchema,
  WikibaseLexemeIdValueSchema,
  WikibaseFormIdValueSchema,
  WikibaseSenseIdValueSchema,
]);

// ============================================================================
// Claim/Statement Schemas
// ============================================================================

export const SnakTypeSchema = z.enum(['value', 'somevalue', 'novalue']);

export const DataTypeSchema = z.enum([
  'commonsMedia',
  'external-id',
  'geo-shape',
  'globe-coordinate',
  'math',
  'monolingualtext',
  'musical-notation',
  'quantity',
  'string',
  'tabular-data',
  'time',
  'url',
  'wikibase-form',
  'wikibase-item',
  'wikibase-lexeme',
  'wikibase-property',
  'wikibase-sense',
]);

export const SnakSchema = z.object({
  snaktype: SnakTypeSchema,
  property: z.string(),
  hash: z.string().optional(),
  datavalue: DataValueSchema.optional(),
  datatype: DataTypeSchema.optional(),
});

export const SnakGroupSchema = z.record(z.string(), z.array(SnakSchema));

export const ReferenceSchema = z.object({
  hash: z.string(),
  snaks: SnakGroupSchema,
  'snaks-order': z.array(z.string()),
});

export const StatementRankSchema = z.enum(['deprecated', 'normal', 'preferred']);

export const StatementSchema = z.object({
  mainsnak: SnakSchema,
  type: z.literal('statement'),
  id: z.string(),
  rank: StatementRankSchema,
  qualifiers: SnakGroupSchema.optional(),
  'qualifiers-order': z.array(z.string()).optional(),
  references: z.array(ReferenceSchema).optional(),
});

export const ClaimsSchema = z.record(z.string(), z.array(StatementSchema));

// ============================================================================
// Entity Schemas
// ============================================================================

export const EntityTypeSchema = z.enum(['item', 'property', 'lexeme']);

export const MultilingualTextSchema = z.object({
  language: z.string(),
  value: z.string(),
});

export const TermRecordSchema = z.record(z.string(), MultilingualTextSchema);

export const AliasEntrySchema = z.object({
  language: z.string(),
  value: z.string(),
});

export const AliasRecordSchema = z.record(z.string(), z.array(AliasEntrySchema));

export const SiteLinkSchema = z.object({
  site: z.string(),
  title: z.string(),
  badges: z.array(z.string()),
  url: z.string().optional(),
});

export const SiteLinkRecordSchema = z.record(z.string(), SiteLinkSchema);

export const BaseEntitySchema = z.object({
  type: EntityTypeSchema,
  id: z.string(),
  labels: TermRecordSchema,
  descriptions: TermRecordSchema,
  aliases: AliasRecordSchema,
  claims: ClaimsSchema,
  lastrevid: z.number().optional(),
  modified: z.string().optional(),
});

export const LexemeFormSchema = z.object({
  id: z.string(),
  representations: TermRecordSchema,
  grammaticalFeatures: z.array(z.string()),
  claims: ClaimsSchema,
});

export const LexemeSenseSchema = z.object({
  id: z.string(),
  glosses: TermRecordSchema,
  claims: ClaimsSchema,
});

export const ItemSchema = BaseEntitySchema.extend({
  type: z.literal('item'),
  sitelinks: SiteLinkRecordSchema,
});

export const PropertySchema = BaseEntitySchema.extend({
  type: z.literal('property'),
  datatype: z.string(),
});

export const LexemeSchema = BaseEntitySchema.extend({
  type: z.literal('lexeme'),
  lexicalCategory: z.string(),
  language: z.string(),
  forms: z.array(LexemeFormSchema),
  senses: z.array(LexemeSenseSchema),
});

export const WikidataEntitySchema = z.discriminatedUnion('type', [
  ItemSchema,
  PropertySchema,
  LexemeSchema,
]);

// ============================================================================
// API Response Schemas
// ============================================================================

/**
 * Search result item from Wikidata API
 */
export const SearchResultItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  pageid: z.number().optional(),
  display: z.object({
    label: z.object({
      value: z.string(),
      language: z.string(),
    }).optional(),
    description: z.object({
      value: z.string(),
      language: z.string(),
    }).optional(),
  }).optional(),
  repository: z.string().optional(),
  url: z.string().optional(),
  concepturi: z.string().optional(),
  label: z.string().optional(),
  description: z.string().optional(),
  match: z.object({
    type: z.string(),
    language: z.string().optional(),
    text: z.string().optional(),
  }).optional(),
  aliases: z.array(z.string()).optional(),
});

/**
 * Search response from Wikidata wbsearchentities API
 */
export const SearchResponseSchema = z.object({
  searchinfo: z.object({
    search: z.string(),
  }).optional(),
  search: z.array(SearchResultItemSchema),
  'search-continue': z.number().optional(),
  success: z.number().optional(),
});

/**
 * Get entities response from Wikidata wbgetentities API
 */
export const GetEntitiesResponseSchema = z.object({
  entities: z.record(z.string(), WikidataEntitySchema),
  success: z.number().optional(),
});

/**
 * Generic API error response
 */
export const ApiErrorSchema = z.object({
  code: z.string(),
  info: z.string(),
  '*': z.string().optional(),
});

/**
 * Generic API response wrapper
 */
export const ApiResponseSchema = z.object({
  error: ApiErrorSchema.optional(),
  success: z.number().optional(),
  warnings: z.record(z.string(), z.object({
    '*': z.string().optional(),
    warnings: z.string().optional(),
  })).optional(),
});

// ============================================================================
// Type Exports (inferred from schemas)
// ============================================================================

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

// ============================================================================
// Parse Functions
// ============================================================================

/**
 * Parse and validate a Wikidata entity
 * @throws {z.ZodError} if validation fails
 */
export function parseWikidataEntity(data: unknown): WikidataEntityZ {
  return WikidataEntitySchema.parse(data);
}

/**
 * Safely parse a Wikidata entity, returning null on failure
 */
export function safeParseWikidataEntity(data: unknown): WikidataEntityZ | null {
  const result = WikidataEntitySchema.safeParse(data);
  return result.success ? result.data : null;
}

/**
 * Parse and validate a search response
 * @throws {z.ZodError} if validation fails
 */
export function parseSearchResponse(data: unknown): SearchResponseZ {
  return SearchResponseSchema.parse(data);
}

/**
 * Safely parse a search response, returning null on failure
 */
export function safeParseSearchResponse(data: unknown): SearchResponseZ | null {
  const result = SearchResponseSchema.safeParse(data);
  return result.success ? result.data : null;
}

/**
 * Parse and validate a get entities response
 * @throws {z.ZodError} if validation fails
 */
export function parseGetEntitiesResponse(data: unknown): GetEntitiesResponseZ {
  return GetEntitiesResponseSchema.parse(data);
}

/**
 * Safely parse a get entities response, returning null on failure
 */
export function safeParseGetEntitiesResponse(data: unknown): GetEntitiesResponseZ | null {
  const result = GetEntitiesResponseSchema.safeParse(data);
  return result.success ? result.data : null;
}

/**
 * Parse and validate an API response
 * @throws {z.ZodError} if validation fails
 */
export function parseApiResponse(data: unknown): ApiResponseZ {
  return ApiResponseSchema.parse(data);
}

/**
 * Safely parse an API response, returning null on failure
 */
export function safeParseApiResponse(data: unknown): ApiResponseZ | null {
  const result = ApiResponseSchema.safeParse(data);
  return result.success ? result.data : null;
}

/**
 * Parse and validate an Item entity
 * @throws {z.ZodError} if validation fails
 */
export function parseItem(data: unknown): ItemZ {
  return ItemSchema.parse(data);
}

/**
 * Safely parse an Item entity, returning null on failure
 */
export function safeParseItem(data: unknown): ItemZ | null {
  const result = ItemSchema.safeParse(data);
  return result.success ? result.data : null;
}

/**
 * Parse and validate a Property entity
 * @throws {z.ZodError} if validation fails
 */
export function parseProperty(data: unknown): PropertyZ {
  return PropertySchema.parse(data);
}

/**
 * Safely parse a Property entity, returning null on failure
 */
export function safeParseProperty(data: unknown): PropertyZ | null {
  const result = PropertySchema.safeParse(data);
  return result.success ? result.data : null;
}

/**
 * Parse and validate a data value
 * @throws {z.ZodError} if validation fails
 */
export function parseDataValue(data: unknown): DataValueZ {
  return DataValueSchema.parse(data);
}

/**
 * Safely parse a data value, returning null on failure
 */
export function safeParseDataValue(data: unknown): DataValueZ | null {
  const result = DataValueSchema.safeParse(data);
  return result.success ? result.data : null;
}
