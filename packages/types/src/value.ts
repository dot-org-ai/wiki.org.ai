/**
 * Wikidata Data Value Types
 * Based on the official Wikidata JSON format specification
 * @see https://www.wikidata.org/wiki/Special:ListDatatypes
 */

/**
 * String value - plain text
 */
export interface StringValue {
  type: 'string';
  value: string;
}

/**
 * Monolingual text value - text with language tag
 */
export interface MonolingualTextValue {
  type: 'monolingualtext';
  value: {
    text: string;
    language: string;
  };
}

/**
 * Entity ID value - reference to another Wikidata entity
 */
export interface WikibaseEntityIdValue {
  type: 'wikibase-entityid';
  value: {
    'entity-type': 'item' | 'property' | 'lexeme' | 'form' | 'sense';
    'numeric-id': number;
    id: string;
  };
}

/**
 * Globe coordinate value - geographic location
 */
export interface GlobeCoordinateValue {
  type: 'globecoordinate';
  value: {
    latitude: number;
    longitude: number;
    altitude: number | null;
    precision: number | null;
    globe: string; // URI, e.g., "http://www.wikidata.org/entity/Q2" for Earth
  };
}

/**
 * Quantity value - numeric value with unit and bounds
 */
export interface QuantityValue {
  type: 'quantity';
  value: {
    amount: string; // String to preserve precision (e.g., "+42")
    unit: string; // URI or "1" for dimensionless
    upperBound?: string;
    lowerBound?: string;
  };
}

/**
 * Time value - temporal point with precision
 */
export interface TimeValue {
  type: 'time';
  value: {
    time: string; // ISO 8601 format, e.g., "+2023-12-25T00:00:00Z"
    timezone: number; // Offset from UTC in minutes
    before: number; // Uncertainty before
    after: number; // Uncertainty after
    precision: TimePrecision;
    calendarmodel: string; // URI, e.g., Gregorian or Julian calendar
  };
}

/**
 * Time precision levels
 * @see https://www.wikidata.org/wiki/Help:Dates
 */
export enum TimePrecision {
  BillionYears = 0,
  HundredMillionYears = 1,
  TenMillionYears = 2,
  MillionYears = 3,
  HundredThousandYears = 4,
  TenThousandYears = 5,
  Millennium = 6,
  Century = 7,
  Decade = 8,
  Year = 9,
  Month = 10,
  Day = 11,
  Hour = 12,
  Minute = 13,
  Second = 14,
}

/**
 * External identifier value
 */
export interface ExternalIdValue {
  type: 'external-id';
  value: string;
}

/**
 * URL value
 */
export interface UrlValue {
  type: 'url';
  value: string;
}

/**
 * Commons media file value
 */
export interface CommonsMediaValue {
  type: 'commonsMedia';
  value: string; // Filename on Wikimedia Commons
}

/**
 * Geographic shape value - reference to Commons Data
 */
export interface GeoShapeValue {
  type: 'geo-shape';
  value: string; // Path on Commons Data
}

/**
 * Tabular data value - reference to Commons Data
 */
export interface TabularDataValue {
  type: 'tabular-data';
  value: string; // Path on Commons Data
}

/**
 * Mathematical expression value
 */
export interface MathValue {
  type: 'math';
  value: string; // LaTeX format
}

/**
 * Musical notation value
 */
export interface MusicalNotationValue {
  type: 'musical-notation';
  value: string; // LilyPond format
}

/**
 * Lexeme ID value
 */
export interface WikibaseLexemeIdValue {
  type: 'wikibase-lexeme';
  value: {
    'entity-type': 'lexeme';
    'numeric-id': number;
    id: string;
  };
}

/**
 * Form ID value (for lexemes)
 */
export interface WikibaseFormIdValue {
  type: 'wikibase-form';
  value: {
    'entity-type': 'form';
    id: string;
  };
}

/**
 * Sense ID value (for lexemes)
 */
export interface WikibaseSenseIdValue {
  type: 'wikibase-sense';
  value: {
    'entity-type': 'sense';
    id: string;
  };
}

/**
 * Union of all data value types
 */
export type DataValue =
  | StringValue
  | MonolingualTextValue
  | WikibaseEntityIdValue
  | GlobeCoordinateValue
  | QuantityValue
  | TimeValue
  | ExternalIdValue
  | UrlValue
  | CommonsMediaValue
  | GeoShapeValue
  | TabularDataValue
  | MathValue
  | MusicalNotationValue
  | WikibaseLexemeIdValue
  | WikibaseFormIdValue
  | WikibaseSenseIdValue;

/**
 * Data value type discriminator
 */
export type DataValueType = DataValue['type'];

/**
 * Extract the value type from a DataValue
 */
export type ExtractDataValue<T extends DataValueType> = Extract<DataValue, { type: T }>;

/**
 * Type guard functions
 */
export function isStringValue(value: DataValue): value is StringValue {
  return value.type === 'string';
}

export function isMonolingualTextValue(value: DataValue): value is MonolingualTextValue {
  return value.type === 'monolingualtext';
}

export function isWikibaseEntityIdValue(value: DataValue): value is WikibaseEntityIdValue {
  return value.type === 'wikibase-entityid';
}

export function isGlobeCoordinateValue(value: DataValue): value is GlobeCoordinateValue {
  return value.type === 'globecoordinate';
}

export function isQuantityValue(value: DataValue): value is QuantityValue {
  return value.type === 'quantity';
}

export function isTimeValue(value: DataValue): value is TimeValue {
  return value.type === 'time';
}

export function isExternalIdValue(value: DataValue): value is ExternalIdValue {
  return value.type === 'external-id';
}

export function isUrlValue(value: DataValue): value is UrlValue {
  return value.type === 'url';
}

export function isCommonsMediaValue(value: DataValue): value is CommonsMediaValue {
  return value.type === 'commonsMedia';
}
