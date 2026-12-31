import type { RendererErrorRequest } from '@shared/dtos/renderer-error.dto'
import type { ApiResult } from '@shared/ipc/ipc.types'

export interface LoggingAPI {
  reportError(errorRequest: RendererErrorRequest): Promise<ApiResult<void>>
}
