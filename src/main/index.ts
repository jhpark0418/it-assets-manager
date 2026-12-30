import 'reflect-metadata'
import { app, BrowserWindow } from 'electron'
import { createWindow } from '@main/windows/main-window'
import { bootstrap } from '@main/bootstrap/bootstrap'
import { closeDatabase } from '@main/infra/database/database.lifecycle'

let isClosingDatabase = false
let canQuit = false

app
  .whenReady()
  .then(async () => {
    await bootstrap()

    app.on('activate', function () {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })
  .catch((error: unknown) => {
    console.error('[Bootstrap] Initialization failed:', error)
    app.quit()
  })

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('will-quit', (event) => {
  if (canQuit) return

  event.preventDefault()

  if (isClosingDatabase) {
    return
  }

  isClosingDatabase = true

  void closeDatabase()
    .then(() => {
      console.log('[Database] Connection closed')
    })
    .catch((error: unknown) => {
      console.error('[Database] Failed to close connection:', error)
    })
    .finally(() => {
      canQuit = true
      app.quit()
    })
})
