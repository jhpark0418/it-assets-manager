import type { ErrorCode } from '@shared/errors/error-codes'
import type { ApiFailure, ApiSuccess } from './ipc.types'

export const success = <T>(data: T): ApiSuccess<T> => {
  return {
    success: true,
    data: data
  }
}

export const failure = (code: ErrorCode, message: string): ApiFailure => {
  return {
    success: false,
    error: {
      code: code,
      message: message
    }
  }
}
