/**
 * Custom error classes for the WikidataClient SDK
 * @module errors
 */
/**
 * Base error class for all Wikidata SDK errors
 */
export class WikidataError extends Error {
    /** Error code for programmatic handling */
    code;
    /** Original cause of the error, if any */
    cause;
    constructor(message, code, cause) {
        super(message);
        this.name = 'WikidataError';
        this.code = code;
        this.cause = cause;
        // Maintains proper stack trace for where our error was thrown
        if (Error.captureStackTrace) {
            Error.captureStackTrace(this, WikidataError);
        }
    }
}
/**
 * Error thrown when an API request fails
 */
export class WikidataApiError extends WikidataError {
    /** HTTP status code */
    status;
    /** Response body, if available */
    responseBody;
    constructor(message, status, code, responseBody, cause) {
        super(message, code ?? `HTTP_${status}`, cause);
        this.name = 'WikidataApiError';
        this.status = status;
        this.responseBody = responseBody;
        if (Error.captureStackTrace) {
            Error.captureStackTrace(this, WikidataApiError);
        }
    }
    /**
     * Check if this is a client error (4xx)
     */
    isClientError() {
        return this.status >= 400 && this.status < 500;
    }
    /**
     * Check if this is a server error (5xx)
     */
    isServerError() {
        return this.status >= 500;
    }
    /**
     * Check if this is a not found error (404)
     */
    isNotFound() {
        return this.status === 404;
    }
    /**
     * Check if this is a rate limit error (429)
     */
    isRateLimited() {
        return this.status === 429;
    }
    /**
     * Check if this is an authentication error (401)
     */
    isUnauthorized() {
        return this.status === 401;
    }
    /**
     * Check if this is a forbidden error (403)
     */
    isForbidden() {
        return this.status === 403;
    }
}
/**
 * Error thrown when a request times out
 */
export class WikidataTimeoutError extends WikidataError {
    /** Timeout duration in milliseconds */
    timeout;
    constructor(timeout, cause) {
        super(`Request timed out after ${timeout}ms`, 'TIMEOUT', cause);
        this.name = 'WikidataTimeoutError';
        this.timeout = timeout;
        if (Error.captureStackTrace) {
            Error.captureStackTrace(this, WikidataTimeoutError);
        }
    }
}
/**
 * Error thrown when a network error occurs
 */
export class WikidataNetworkError extends WikidataError {
    constructor(message, cause) {
        super(message, 'NETWORK_ERROR', cause);
        this.name = 'WikidataNetworkError';
        if (Error.captureStackTrace) {
            Error.captureStackTrace(this, WikidataNetworkError);
        }
    }
}
/**
 * Error thrown when validation fails
 */
export class WikidataValidationError extends WikidataError {
    /** Field that failed validation */
    field;
    /** The invalid value */
    value;
    constructor(message, field, value, cause) {
        super(message, 'VALIDATION_ERROR', cause);
        this.name = 'WikidataValidationError';
        this.field = field;
        this.value = value;
        if (Error.captureStackTrace) {
            Error.captureStackTrace(this, WikidataValidationError);
        }
    }
}
/**
 * Error thrown when an entity is not found
 */
export class WikidataNotFoundError extends WikidataError {
    /** Entity ID that was not found */
    entityId;
    constructor(entityId, cause) {
        super(`Entity not found: ${entityId}`, 'NOT_FOUND', cause);
        this.name = 'WikidataNotFoundError';
        this.entityId = entityId;
        if (Error.captureStackTrace) {
            Error.captureStackTrace(this, WikidataNotFoundError);
        }
    }
}
/**
 * Error thrown when the cache operation fails
 */
export class WikidataCacheError extends WikidataError {
    constructor(message, cause) {
        super(message, 'CACHE_ERROR', cause);
        this.name = 'WikidataCacheError';
        if (Error.captureStackTrace) {
            Error.captureStackTrace(this, WikidataCacheError);
        }
    }
}
/**
 * Error thrown when batch operations fail
 */
export class WikidataBatchError extends WikidataError {
    /** IDs that failed */
    failedIds;
    /** Partial results that succeeded */
    partialResults;
    constructor(message, failedIds, partialResults, cause) {
        super(message, 'BATCH_ERROR', cause);
        this.name = 'WikidataBatchError';
        this.failedIds = failedIds;
        this.partialResults = partialResults;
        if (Error.captureStackTrace) {
            Error.captureStackTrace(this, WikidataBatchError);
        }
    }
}
/**
 * Type guard to check if an error is a WikidataError
 */
export function isWikidataError(error) {
    return error instanceof WikidataError;
}
/**
 * Type guard to check if an error is a WikidataApiError
 */
export function isWikidataApiError(error) {
    return error instanceof WikidataApiError;
}
/**
 * Type guard to check if an error is a WikidataTimeoutError
 */
export function isWikidataTimeoutError(error) {
    return error instanceof WikidataTimeoutError;
}
/**
 * Type guard to check if an error is a WikidataNotFoundError
 */
export function isWikidataNotFoundError(error) {
    return error instanceof WikidataNotFoundError;
}
//# sourceMappingURL=errors.js.map