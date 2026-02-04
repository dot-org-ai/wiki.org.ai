/**
 * Custom error classes for the WikidataClient SDK
 * @module errors
 */
/**
 * Base error class for all Wikidata SDK errors
 */
export declare class WikidataError extends Error {
    /** Error code for programmatic handling */
    readonly code: string;
    /** Original cause of the error, if any */
    readonly cause?: Error;
    constructor(message: string, code: string, cause?: Error);
}
/**
 * Error thrown when an API request fails
 */
export declare class WikidataApiError extends WikidataError {
    /** HTTP status code */
    readonly status: number;
    /** Response body, if available */
    readonly responseBody?: unknown;
    constructor(message: string, status: number, code?: string, responseBody?: unknown, cause?: Error);
    /**
     * Check if this is a client error (4xx)
     */
    isClientError(): boolean;
    /**
     * Check if this is a server error (5xx)
     */
    isServerError(): boolean;
    /**
     * Check if this is a not found error (404)
     */
    isNotFound(): boolean;
    /**
     * Check if this is a rate limit error (429)
     */
    isRateLimited(): boolean;
    /**
     * Check if this is an authentication error (401)
     */
    isUnauthorized(): boolean;
    /**
     * Check if this is a forbidden error (403)
     */
    isForbidden(): boolean;
}
/**
 * Error thrown when a request times out
 */
export declare class WikidataTimeoutError extends WikidataError {
    /** Timeout duration in milliseconds */
    readonly timeout: number;
    constructor(timeout: number, cause?: Error);
}
/**
 * Error thrown when a network error occurs
 */
export declare class WikidataNetworkError extends WikidataError {
    constructor(message: string, cause?: Error);
}
/**
 * Error thrown when validation fails
 */
export declare class WikidataValidationError extends WikidataError {
    /** Field that failed validation */
    readonly field?: string;
    /** The invalid value */
    readonly value?: unknown;
    constructor(message: string, field?: string, value?: unknown, cause?: Error);
}
/**
 * Error thrown when an entity is not found
 */
export declare class WikidataNotFoundError extends WikidataError {
    /** Entity ID that was not found */
    readonly entityId: string;
    constructor(entityId: string, cause?: Error);
}
/**
 * Error thrown when the cache operation fails
 */
export declare class WikidataCacheError extends WikidataError {
    constructor(message: string, cause?: Error);
}
/**
 * Error thrown when batch operations fail
 */
export declare class WikidataBatchError extends WikidataError {
    /** IDs that failed */
    readonly failedIds: string[];
    /** Partial results that succeeded */
    readonly partialResults?: Map<string, unknown>;
    constructor(message: string, failedIds: string[], partialResults?: Map<string, unknown>, cause?: Error);
}
/**
 * Type guard to check if an error is a WikidataError
 */
export declare function isWikidataError(error: unknown): error is WikidataError;
/**
 * Type guard to check if an error is a WikidataApiError
 */
export declare function isWikidataApiError(error: unknown): error is WikidataApiError;
/**
 * Type guard to check if an error is a WikidataTimeoutError
 */
export declare function isWikidataTimeoutError(error: unknown): error is WikidataTimeoutError;
/**
 * Type guard to check if an error is a WikidataNotFoundError
 */
export declare function isWikidataNotFoundError(error: unknown): error is WikidataNotFoundError;
//# sourceMappingURL=errors.d.ts.map