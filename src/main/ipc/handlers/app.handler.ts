import { APP_NAME } from '@shared/constants/app.constants'
import type { AppInfoResponse } from '@shared/dtos/app-info.dto'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import { app, ipcMain } from 'electron'

export const registerAppHandlers = (): void => {
  ipcMain.handle(IPC_CHANNELS.APP.GET_VERSION, () => {
    return app.getVersion()
  })

  ipcMain.handle(IPC_CHANNELS.APP.GET_INFO, (): AppInfoResponse => {
    return {
      name: APP_NAME,
      version: app.getVersion()
    }
  })
}
