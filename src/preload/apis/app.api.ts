import { IPC_CHANNELS } from '@shared/ipc/channels'
import type { AppAPI } from '@shared/ipc/contracts/app.api.contract'
import { ipcRenderer } from 'electron'

export const appApi: AppAPI = {
  getVersion: () => ipcRenderer.invoke(IPC_CHANNELS.APP.GET_VERSION),
  getInfo: () => ipcRenderer.invoke(IPC_CHANNELS.APP.GET_INFO)
}
