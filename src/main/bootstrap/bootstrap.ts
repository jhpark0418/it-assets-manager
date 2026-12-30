import { electronApp, optimizer } from '@electron-toolkit/utils'
import { initializeDatabase } from '@main/infra/database/database.lifecycle'
import { runDatabaseMigrations } from '@main/infra/database/database.migration'
import { registerIpcHandlers } from '@main/ipc/register-handlers'
import { createWindow } from '@main/windows/main-window'
import { app } from 'electron'

export const bootstrap = async (): Promise<void> => {
  electronApp.setAppUserModelId('com.electron')

  await initializeDatabase()

  await runDatabaseMigrations()

  registerIpcHandlers()

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  createWindow()
}
