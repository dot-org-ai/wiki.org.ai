/**
 * Custom error classes for the WikidataClient SDK
 * @module errors
 */

// Re-export base error classes from @dotdo/client
export {
  BaseApiError,
  NetworkError,
  TimeoutError,
  NotFoundError,
  RateLimitError,
  ServerError,
  ValidationError,
  isApiError,
  createErrorFromStatus,
} from '@dotdo/client'
export type { ErrorCode, ErrorOptions } from '@dotdo/client'

import {
  BaseApiError,
  NetworkError,
  TimeoutError,
  ValidationError,
  isApiError,
} from '@dotdo/client'

// ============================================================================
// Backward-compatible aliases for deprecated Wikidata-prefixed error classes
// These re-export base classes for code that still imports the old names
// ============================================================================

/**
 * @deprecated Use BaseApiError from @dotdo/client instead
 */
export const WikidataError = BaseApiError

/**
 * @deprecated Use BaseApiError from @dotdo/client instead
 */
export type WikidataError = BaseApiError

/**
 * @deprecated Use TimeoutError from @dotdo/client instead
 */
export const WikidataTimeoutError = TimeoutError

/**
 * @deprecated Use TimeoutError from @dotdo/client instead
 */
export type WikidataTimeoutError = TimeoutError

/**
 * @deprecated Use NetworkError from @dotdo/client instead
 */
export const WikidataNetworkError = NetworkError

/**
 * @deprecated Use NetworkError from @dotdo/client instead
 */
export type WikidataNetworkError = NetworkError

/**
 * @deprecated Use ValidationError from @dotdo/client instead
 */
export const WikidataValidationError = ValidationError

/**
 * @deprecated Use ValidationError from @dotdo/client instead
 */
export type WikidataValidationError = ValidationError

/**
 * @deprecated Use isApiError from @dotdo/client instead
 */
export const isWikidataError = isApiError

/**
 * @deprecated Use isApiError from @dotdo/client and check error.code === 'TIMEOUT' instead
 */
export function isWikidataTimeoutError(error: unknown): error is TimeoutError {
  return error instanceof TimeoutError
}

// ============================================================================
// Wikidata-specific domain errors (extend BaseApiError)
// ============================================================================

/**
 * Wikidata-specific API error with status code and response body
 */
export class WikidataApiError extends BaseApiError {
  /** HTTP status code */
  public readonly status: number

  /** Response body, if available */
  public readonly responseBody?: unknown

  constructor(
    message: string,
    status: number,
    code?: string,
    responseBody?: unknown,
    cause?: Error
  ) {
    super({
      code: code === 'NOT_FOUND' ? 'NOT_FOUND' :
            code === 'RATE_LIMITED' ? 'RATE_LIMITED' :
            status >= 500 ? 'SERVER_ERROR' :
            status >= 400 ? 'VALIDATION_ERROR' : 'UNKNOWN_ERROR',
      message,
      cause,
      statusCode: status,
      isRetryable: status >= 500 || status === 429,
      details: responseBody ? { responseBody } : undefined,
    })
    this.name = 'WikidataApiError'
    this.status = status
    this.responseBody = responseBody
  }

  /**
   * Check if this is a client error (4xx)
   */
  isClientError(): boolean {
    return this.status >= 400 && this.status < 500
  }

  /**
   * Check if this is a server error (5xx)
   */
  isServerError(): boolean {
    return this.status >= 500
  }

  /**
   * Check if this is a not found error (404)
   */
  isNotFound(): boolean {
    return this.status === 404
  }

  /**
   * Check if this is a rate limit error (429)
   */
  isRateLimited(): boolean {
    return this.status === 429
  }

  /**
   * Check if this is an authentication error (401)
   */
  isUnauthorized(): boolean {
    return this.status === 401
  }

  /**
   * Check if this is a forbidden error (403)
   */
  isForbidden(): boolean {
    return this.status === 403
  }
}

/**
 * Error thrown when an entity is not found
 */
export class WikidataNotFoundError extends BaseApiError {
  /** Entity ID that was not found */
  public readonly entityId: string

  constructor(entityId: string, cause?: Error) {
    super({
      code: 'NOT_FOUND',
      message: `Entity not found: ${entityId}`,
      cause,
      statusCode: 404,
      isRetryable: false,
      details: { entityId },
    })
    this.name = 'WikidataNotFoundError'
    this.entityId = entityId
  }
}

/**
 * Error thrown when the cache operation fails
 */
export class WikidataCacheError extends BaseApiError {
  constructor(message: string, cause?: Error) {
    super({
      code: 'UNKNOWN_ERROR',
      message,
      cause,
      isRetryable: false,
    })
    this.name = 'WikidataCacheError'
  }
}

/**
 * Error thrown when batch operations fail
 */
export class WikidataBatchError extends BaseApiError {
  /** IDs that failed */
  public readonly failedIds: string[]

  /** Partial results that succeeded */
  public readonly partialResults?: Map<string, unknown>

  constructor(
    message: string,
    failedIds: string[],
    partialResults?: Map<string, unknown>,
    cause?: Error
  ) {
    super({
      code: 'UNKNOWN_ERROR',
      message,
      cause,
      isRetryable: false,
      details: { failedIds, partialResultCount: partialResults?.size },
    })
    this.name = 'WikidataBatchError'
    this.failedIds = failedIds
    this.partialResults = partialResults
  }
}

/**
 * Type guard to check if an error is a WikidataApiError
 */
export function isWikidataApiError(error: unknown): error is WikidataApiError {
  return error instanceof WikidataApiError
}

/**
 * Type guard to check if an error is a WikidataNotFoundError
 */
export function isWikidataNotFoundError(error: unknown): error is WikidataNotFoundError {
  return error instanceof WikidataNotFoundError
}
