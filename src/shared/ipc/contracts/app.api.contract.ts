import type { AppInfoResponse } from '@shared/dtos/app-info.dto'
import type { ApiResult } from '../ipc.types'

export interface AppAPI {
  getVersion(): Promise<ApiResult<string>>
  getInfo(): Promise<ApiResult<AppInfoResponse>>
}
