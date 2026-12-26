import { DomainError } from '../../domain/scoring'
import type { ApiError, ApiErrorCode } from '../../shared/desktop-api'

export class DesktopServiceError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    message: string,
    readonly retryable = false,
    options?: ErrorOptions,
  ) {
    super(message, options)
    this.name = 'DesktopServiceError'
  }
}

interface NodeError extends Error {
  code?: string
}

function isNodeError(error: unknown): error is NodeError {
  return error instanceof Error && 'code' in error
}

function filesystemErrorCode(error: NodeError): ApiErrorCode {
  if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return 'NOT_FOUND'
  if (error.code === 'EACCES' || error.code === 'EPERM')
    return 'PERMISSION_DENIED'
  return 'IO_ERROR'
}

export function toApiError(error: unknown, operation: string): ApiError {
  if (error instanceof DesktopServiceError) {
    return {
      code: error.code,
      message: error.message,
      operation,
      retryable: error.retryable,
    }
  }
  if (error instanceof DomainError) {
    return {
      code: error.code,
      message: error.message,
      operation,
      retryable: false,
    }
  }
  if (isNodeError(error)) {
    return {
      code: filesystemErrorCode(error),
      message: `${operation} failed: ${error.message}`,
      operation,
      retryable: error.code !== 'EACCES' && error.code !== 'EPERM',
    }
  }
  return {
    code: 'UNKNOWN',
    message:
      error instanceof Error
        ? `${operation} failed: ${error.message}`
        : `${operation} failed for an unknown reason.`,
    operation,
    retryable: false,
  }
}

export function serviceError(
  code: ApiErrorCode,
  operation: string,
  cause: unknown,
): DesktopServiceError {
  const message =
    cause instanceof Error ? cause.message : 'An unknown system error occurred.'
  const resolvedCode = isNodeError(cause) ? filesystemErrorCode(cause) : code
  return new DesktopServiceError(
    resolvedCode,
    `${operation} failed: ${message}`,
    resolvedCode === 'IO_ERROR' || resolvedCode === 'PERMISSION_DENIED',
    cause instanceof Error ? { cause } : undefined,
  )
}
