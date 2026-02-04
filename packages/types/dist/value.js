/**
 * Wikidata Data Value Types
 * Based on the official Wikidata JSON format specification
 * @see https://www.wikidata.org/wiki/Special:ListDatatypes
 */
/**
 * Time precision levels
 * @see https://www.wikidata.org/wiki/Help:Dates
 */
export var TimePrecision;
(function (TimePrecision) {
    TimePrecision[TimePrecision["BillionYears"] = 0] = "BillionYears";
    TimePrecision[TimePrecision["HundredMillionYears"] = 1] = "HundredMillionYears";
    TimePrecision[TimePrecision["TenMillionYears"] = 2] = "TenMillionYears";
    TimePrecision[TimePrecision["MillionYears"] = 3] = "MillionYears";
    TimePrecision[TimePrecision["HundredThousandYears"] = 4] = "HundredThousandYears";
    TimePrecision[TimePrecision["TenThousandYears"] = 5] = "TenThousandYears";
    TimePrecision[TimePrecision["Millennium"] = 6] = "Millennium";
    TimePrecision[TimePrecision["Century"] = 7] = "Century";
    TimePrecision[TimePrecision["Decade"] = 8] = "Decade";
    TimePrecision[TimePrecision["Year"] = 9] = "Year";
    TimePrecision[TimePrecision["Month"] = 10] = "Month";
    TimePrecision[TimePrecision["Day"] = 11] = "Day";
    TimePrecision[TimePrecision["Hour"] = 12] = "Hour";
    TimePrecision[TimePrecision["Minute"] = 13] = "Minute";
    TimePrecision[TimePrecision["Second"] = 14] = "Second";
})(TimePrecision || (TimePrecision = {}));
/**
 * Type guard functions
 */
export function isStringValue(value) {
    return value.type === 'string';
}
export function isMonolingualTextValue(value) {
    return value.type === 'monolingualtext';
}
export function isWikibaseEntityIdValue(value) {
    return value.type === 'wikibase-entityid';
}
export function isGlobeCoordinateValue(value) {
    return value.type === 'globecoordinate';
}
export function isQuantityValue(value) {
    return value.type === 'quantity';
}
export function isTimeValue(value) {
    return value.type === 'time';
}
export function isExternalIdValue(value) {
    return value.type === 'external-id';
}
export function isUrlValue(value) {
    return value.type === 'url';
}
export function isCommonsMediaValue(value) {
    return value.type === 'commonsMedia';
}
//# sourceMappingURL=value.js.map