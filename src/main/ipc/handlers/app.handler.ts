import { IPC_CHANNELS } from '@shared/ipc/channels'
import { app, ipcMain } from 'electron'
import { withIpcHandler } from '@main/ipc/wrappers/ipc-handler.wrapper'
import type { AppInfoResponse } from '@shared/dtos/app-info.dto'
import { APP_NAME } from '@shared/constants/app.constants'

export const registerAppHandlers = (): void => {
  ipcMain.handle(
    IPC_CHANNELS.APP.GET_VERSION,
    withIpcHandler(() => app.getVersion())
  )

  ipcMain.handle(
    IPC_CHANNELS.APP.GET_INFO,
    withIpcHandler((): AppInfoResponse => {
      return {
        name: APP_NAME,
        version: app.getVersion()
      }
    })
  )
}
