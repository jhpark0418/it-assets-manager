import { is } from '@electron-toolkit/utils'
import { isAllowedExternalUrl } from '@main/common/security/external-url.validator'
import { registerTrustedRenderer } from '@main/common/security/ipc-sender.validator'
import { BrowserWindow, shell } from 'electron'
import { join } from 'path'
import { pathToFileURL } from 'url'
import { logger } from '@main/common/logging/logger'

const windowLogger = logger.scope('Window')

export function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 600,
    resizable: true,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  // 페이지 이동 제어
  mainWindow.webContents.on('will-navigate', (event) => {
    event.preventDefault()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    if (isAllowedExternalUrl(details.url)) {
      shell.openExternal(details.url).catch(() => {
        windowLogger.error('Failed to open external URL')
      })
    }

    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    // 개발 환경
    const rendererUrl = process.env['ELECTRON_RENDERER_URL']

    registerTrustedRenderer(mainWindow.webContents, rendererUrl)

    mainWindow.loadURL(rendererUrl)
  } else {
    // 프로덕션 환경
    const rendererPath = join(__dirname, '../renderer/index.html')
    const rendererUrl = pathToFileURL(rendererPath).href

    registerTrustedRenderer(mainWindow.webContents, rendererUrl)

    mainWindow.loadFile(rendererPath)
  }
}
