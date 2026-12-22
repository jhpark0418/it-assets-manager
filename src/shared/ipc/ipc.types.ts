import type { ApiError } from '@shared/errors/error.types'

export interface ApiSuccess<T> {
  success: true
  data: T
}

export interface ApiFailure {
  success: false
  error: ApiError
}

export type ApiResult<T> = ApiSuccess<T> | ApiFailure
