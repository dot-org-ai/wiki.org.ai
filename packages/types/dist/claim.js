/**
 * Wikidata Claim Types
 * Based on the official Wikidata JSON format specification
 * @see https://www.mediawiki.org/wiki/Wikibase/DataModel/JSON
 */
/**
 * Get all statements for a property
 */
export function getStatements(claims, property) {
    return claims[property] ?? [];
}
/**
 * Get the best (preferred or normal) statements for a property
 */
export function getBestStatements(claims, property) {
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
export function getStatementValue(claims, property) {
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
export function hasClaimValue(claims, property, entityId) {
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
export function getReferencedEntityIds(claims) {
    const ids = new Set();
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
//# sourceMappingURL=claim.js.map