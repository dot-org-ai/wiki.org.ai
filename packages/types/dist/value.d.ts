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
        globe: string;
    };
}
/**
 * Quantity value - numeric value with unit and bounds
 */
export interface QuantityValue {
    type: 'quantity';
    value: {
        amount: string;
        unit: string;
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
        time: string;
        timezone: number;
        before: number;
        after: number;
        precision: TimePrecision;
        calendarmodel: string;
    };
}
/**
 * Time precision levels
 * @see https://www.wikidata.org/wiki/Help:Dates
 */
export declare enum TimePrecision {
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
    Second = 14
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
    value: string;
}
/**
 * Geographic shape value - reference to Commons Data
 */
export interface GeoShapeValue {
    type: 'geo-shape';
    value: string;
}
/**
 * Tabular data value - reference to Commons Data
 */
export interface TabularDataValue {
    type: 'tabular-data';
    value: string;
}
/**
 * Mathematical expression value
 */
export interface MathValue {
    type: 'math';
    value: string;
}
/**
 * Musical notation value
 */
export interface MusicalNotationValue {
    type: 'musical-notation';
    value: string;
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
export type DataValue = StringValue | MonolingualTextValue | WikibaseEntityIdValue | GlobeCoordinateValue | QuantityValue | TimeValue | ExternalIdValue | UrlValue | CommonsMediaValue | GeoShapeValue | TabularDataValue | MathValue | MusicalNotationValue | WikibaseLexemeIdValue | WikibaseFormIdValue | WikibaseSenseIdValue;
/**
 * Data value type discriminator
 */
export type DataValueType = DataValue['type'];
/**
 * Extract the value type from a DataValue
 */
export type ExtractDataValue<T extends DataValueType> = Extract<DataValue, {
    type: T;
}>;
/**
 * Type guard functions
 */
export declare function isStringValue(value: DataValue): value is StringValue;
export declare function isMonolingualTextValue(value: DataValue): value is MonolingualTextValue;
export declare function isWikibaseEntityIdValue(value: DataValue): value is WikibaseEntityIdValue;
export declare function isGlobeCoordinateValue(value: DataValue): value is GlobeCoordinateValue;
export declare function isQuantityValue(value: DataValue): value is QuantityValue;
export declare function isTimeValue(value: DataValue): value is TimeValue;
export declare function isExternalIdValue(value: DataValue): value is ExternalIdValue;
export declare function isUrlValue(value: DataValue): value is UrlValue;
export declare function isCommonsMediaValue(value: DataValue): value is CommonsMediaValue;
//# sourceMappingURL=value.d.ts.map