/**
 * @wiki.org.ai/types
 * Shared TypeScript types for Wikidata entities
 */

// Entity types
export type {
  EntityType,
  MultilingualText,
  TermRecord,
  AliasEntry,
  AliasRecord,
  SiteLink,
  SiteLinkRecord,
  BaseEntity,
  Item,
  Property,
  Lexeme,
  LexemeForm,
  LexemeSense,
  WikidataEntity,
} from './entity.js';

export {
  ENTITY_ID_PATTERNS,
  isValidEntityId,
  isItemId,
  isPropertyId,
  isLexemeId,
  getEntityType,
  getNumericId,
  isItem,
  isProperty,
  isLexeme,
  getLabel,
  getDescription,
  getAliases,
  getWikipediaUrl,
  CommonProperties,
  CommonItems,
} from './entity.js';

// Claim types
export type {
  SnakType,
  Snak,
  DataType,
  SnakGroup,
  Reference,
  StatementRank,
  Qualifiers,
  Statement,
  Claims,
  StatementValue,
  SimpleClaim,
} from './claim.js';

export {
  getStatements,
  getBestStatements,
  getStatementValue,
  hasClaimValue,
  getReferencedEntityIds,
} from './claim.js';

// Value types
export type {
  StringValue,
  MonolingualTextValue,
  WikibaseEntityIdValue,
  GlobeCoordinateValue,
  QuantityValue,
  TimeValue,
  ExternalIdValue,
  UrlValue,
  CommonsMediaValue,
  GeoShapeValue,
  TabularDataValue,
  MathValue,
  MusicalNotationValue,
  WikibaseLexemeIdValue,
  WikibaseFormIdValue,
  WikibaseSenseIdValue,
  DataValue,
  DataValueType,
  ExtractDataValue,
} from './value.js';

export {
  TimePrecision,
  isStringValue,
  isMonolingualTextValue,
  isWikibaseEntityIdValue,
  isGlobeCoordinateValue,
  isQuantityValue,
  isTimeValue,
  isExternalIdValue,
  isUrlValue,
  isCommonsMediaValue,
} from './value.js';

// Zod validation schemas
export {
  // Data Value Schemas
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
  DataValueSchema,
  // Claim/Statement Schemas
  SnakTypeSchema,
  DataTypeSchema,
  SnakSchema,
  SnakGroupSchema,
  ReferenceSchema,
  StatementRankSchema,
  StatementSchema,
  ClaimsSchema,
  // Entity Schemas
  EntityTypeSchema,
  MultilingualTextSchema,
  TermRecordSchema,
  AliasEntrySchema,
  AliasRecordSchema,
  SiteLinkSchema,
  SiteLinkRecordSchema,
  BaseEntitySchema,
  LexemeFormSchema,
  LexemeSenseSchema,
  ItemSchema,
  PropertySchema,
  LexemeSchema,
  WikidataEntitySchema,
  // API Response Schemas
  SearchResultItemSchema,
  SearchResponseSchema,
  GetEntitiesResponseSchema,
  ApiErrorSchema,
  ApiResponseSchema,
  // Parse Functions
  parseWikidataEntity,
  safeParseWikidataEntity,
  parseSearchResponse,
  safeParseSearchResponse,
  parseGetEntitiesResponse,
  safeParseGetEntitiesResponse,
  parseApiResponse,
  safeParseApiResponse,
  parseItem,
  safeParseItem,
  parseProperty,
  safeParseProperty,
  parseDataValue,
  safeParseDataValue,
} from './schemas.js';

// Zod-inferred types (suffixed with Z to distinguish from original types)
export type {
  DataValueZ,
  SnakZ,
  StatementZ,
  ClaimsZ,
  WikidataEntityZ,
  ItemZ,
  PropertyZ,
  LexemeZ,
  SearchResultItemZ,
  SearchResponseZ,
  GetEntitiesResponseZ,
  ApiErrorZ,
  ApiResponseZ,
} from './schemas.js';
