import { electronApp, optimizer } from '@electron-toolkit/utils'
import { registerIpcHandlers } from '@main/ipc/register-handlers'
import { createWindow } from '@main/windows/main-window'
import { app } from 'electron'

export const bootstrap = (): void => {
  electronApp.setAppUserModelId('com.electron')

  registerIpcHandlers()

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  createWindow()
}
