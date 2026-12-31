import type { ApiFailure } from '@shared/ipc/ipc.types'
import { AppError } from './app.error'
import { failure } from '@shared/ipc/ipc-result'
import { ERROR_CODES } from '@shared/errors/error-codes'
import { logger } from '@main/common/logging/logger'

const errorLogger = logger.scope('ErrorHandler')

export const handleError = (error: unknown): ApiFailure => {
  if (error instanceof AppError) {
    return failure(error.code, error.message)
  }

  errorLogger.error(error)

  return failure(ERROR_CODES.INTERNAL_ERROR, '시스템 오류가 발생했습니다.')
}
