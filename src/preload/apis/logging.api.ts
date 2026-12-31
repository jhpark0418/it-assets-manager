import { ipcRenderer } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import type { LoggingAPI } from '@shared/ipc/contracts/logging.api.contract'

export const loggingApi: LoggingAPI = {
  reportError: (request) => ipcRenderer.invoke(IPC_CHANNELS.LOGGING.REPORT_ERROR, request)
}
