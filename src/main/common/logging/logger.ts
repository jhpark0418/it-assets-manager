import log from 'electron-log/main'
import { is } from '@electron-toolkit/utils'
import { app } from 'electron'
import { join } from 'node:path'

const logLevel = is.dev ? 'debug' : 'info'
const logFormat = '[{y}-{m}-{d} {h}:{i}:{s}.{ms}] [{level}]{scope} {text}'

log.transports.console.level = logLevel
log.transports.file.level = logLevel

log.transports.console.format = logFormat
log.transports.file.format = logFormat

log.transports.file.resolvePathFn = () => {
  const fileName = is.dev ? 'main-dev.log' : 'main.log'

  return join(app.getPath('userData'), 'logs', fileName)
}

log.transports.file.maxSize = 5 * 1024 * 1024

export const logger = log
