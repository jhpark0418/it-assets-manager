import type { AppAPI } from '@shared/ipc/contracts/app.api.contract'
import type { LoggingAPI } from './contracts/logging.api.contract'

export interface API {
  app: AppAPI
  logging: LoggingAPI
}
