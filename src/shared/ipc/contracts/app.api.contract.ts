import type { AppInfoResponse } from '@shared/dtos/app-info.dto'

export interface AppAPI {
  getVersion(): Promise<string>
  getInfo(): Promise<AppInfoResponse>
}
