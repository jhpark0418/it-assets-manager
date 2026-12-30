import { app } from 'electron'
import { join } from 'node:path'

export const getDatabaseDirectory = (): string => {
  return join(app.getPath('userData'), 'database')
}

export const getDatabasePath = (): string => {
  const fileName = app.isPackaged ? 'it-assets-manager.db' : 'it-assets-manager-dev.db'

  return join(getDatabaseDirectory(), fileName)
}
