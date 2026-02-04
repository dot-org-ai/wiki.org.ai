/**
 * Wikidata Entity Types
 * Based on the official Wikidata JSON format specification
 * @see https://www.mediawiki.org/wiki/Wikibase/DataModel/JSON
 */
/**
 * Entity ID patterns
 */
export const ENTITY_ID_PATTERNS = {
    item: /^Q\d+$/,
    property: /^P\d+$/,
    lexeme: /^L\d+$/,
    form: /^L\d+-F\d+$/,
    sense: /^L\d+-S\d+$/,
};
/**
 * Check if a string is a valid entity ID
 */
export function isValidEntityId(id) {
    return (ENTITY_ID_PATTERNS.item.test(id) ||
        ENTITY_ID_PATTERNS.property.test(id) ||
        ENTITY_ID_PATTERNS.lexeme.test(id));
}
/**
 * Check if a string is an item ID
 */
export function isItemId(id) {
    return ENTITY_ID_PATTERNS.item.test(id);
}
/**
 * Check if a string is a property ID
 */
export function isPropertyId(id) {
    return ENTITY_ID_PATTERNS.property.test(id);
}
/**
 * Check if a string is a lexeme ID
 */
export function isLexemeId(id) {
    return ENTITY_ID_PATTERNS.lexeme.test(id);
}
/**
 * Get the entity type from an ID
 */
export function getEntityType(id) {
    if (isItemId(id))
        return 'item';
    if (isPropertyId(id))
        return 'property';
    if (isLexemeId(id))
        return 'lexeme';
    return null;
}
/**
 * Extract the numeric part of an entity ID
 */
export function getNumericId(id) {
    const match = id.match(/^[QPL](\d+)$/);
    return match ? parseInt(match[1], 10) : null;
}
/**
 * Type guard for Item
 */
export function isItem(entity) {
    return entity.type === 'item';
}
/**
 * Type guard for Property
 */
export function isProperty(entity) {
    return entity.type === 'property';
}
/**
 * Type guard for Lexeme
 */
export function isLexeme(entity) {
    return entity.type === 'lexeme';
}
/**
 * Get label in a specific language with fallback
 */
export function getLabel(entity, language, fallback = 'en') {
    return entity.labels[language]?.value ?? entity.labels[fallback]?.value ?? null;
}
/**
 * Get description in a specific language with fallback
 */
export function getDescription(entity, language, fallback = 'en') {
    return entity.descriptions[language]?.value ?? entity.descriptions[fallback]?.value ?? null;
}
/**
 * Get aliases in a specific language
 */
export function getAliases(entity, language) {
    return entity.aliases[language]?.map((a) => a.value) ?? [];
}
/**
 * Get Wikipedia URL for an item
 */
export function getWikipediaUrl(item, language) {
    const siteId = `${language}wiki`;
    const sitelink = item.sitelinks[siteId];
    if (!sitelink)
        return null;
    const title = encodeURIComponent(sitelink.title.replace(/ /g, '_'));
    return `https://${language}.wikipedia.org/wiki/${title}`;
}
/**
 * Common Wikidata property IDs
 */
export const CommonProperties = {
    instanceOf: 'P31',
    subclassOf: 'P279',
    partOf: 'P361',
    hasPart: 'P527',
    country: 'P17',
    locatedIn: 'P131',
    coordinate: 'P625',
    image: 'P18',
    logo: 'P154',
    dateOfBirth: 'P569',
    dateOfDeath: 'P570',
    startTime: 'P580',
    endTime: 'P582',
    pointInTime: 'P585',
    occupation: 'P106',
    employer: 'P108',
    educatedAt: 'P69',
    memberOf: 'P463',
    website: 'P856',
    population: 'P1082',
    areaTotal: 'P2046',
    elevation: 'P2044',
};
/**
 * Common Wikidata item IDs
 */
export const CommonItems = {
    human: 'Q5',
    male: 'Q6581097',
    female: 'Q6581072',
    country: 'Q6256',
    city: 'Q515',
    company: 'Q4830453',
    organization: 'Q43229',
    film: 'Q11424',
    book: 'Q571',
    album: 'Q482994',
    song: 'Q7366',
    university: 'Q3918',
    planet: 'Q634',
    star: 'Q523',
};
//# sourceMappingURL=entity.js.map