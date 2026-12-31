import 'reflect-metadata'
import { app, BrowserWindow } from 'electron'
import { createWindow } from '@main/windows/main-window'
import { bootstrap } from '@main/bootstrap/bootstrap'
import { closeDatabase } from '@main/infra/database/database.lifecycle'
import { logger } from '@main/common/logging/logger'

const bootstrapLogger = logger.scope('Bootstrap')
const databaseLogger = logger.scope('Database')

let isClosingDatabase = false
let canQuit = false

app
  .whenReady()
  .then(async () => {
    logger.info('Log file:', logger.transports.file.getFile().path)

    bootstrapLogger.info('Initializing application')

    await bootstrap()

    bootstrapLogger.info('Application initialized')

    app.on('activate', function () {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })
  .catch((error: unknown) => {
    bootstrapLogger.error('Initialization failed:', error)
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
      databaseLogger.info('Connection closed')
    })
    .catch((error: unknown) => {
      databaseLogger.error('Failed to close connection:', error)
    })
    .finally(() => {
      canQuit = true
      app.quit()
    })
})
