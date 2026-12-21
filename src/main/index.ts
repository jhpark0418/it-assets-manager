import { app, BrowserWindow } from 'electron'
import { createWindow } from '@main/windows/main-window'
import { bootstrap } from '@main/bootstrap/bootstrap'

app.whenReady().then(() => {
  bootstrap()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
