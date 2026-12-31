import { mkdir } from 'node:fs/promises'
import { DataSource } from 'typeorm'
import { getDatabaseDirectory } from '@main/infra/database/database.config'
import { createDataSource } from '@main/infra/database/data-source'
import { applyDatabasePragmas } from '@main/infra/database/database.pragmas'
import { logger } from '@main/common/logging/logger'

const databaseLogger = logger.scope('Database')

let dataSource: DataSource | null = null

export const initializeDatabase = async (): Promise<void> => {
  if (dataSource?.isInitialized) {
    return
  }

  await mkdir(getDatabaseDirectory(), {
    recursive: true
  })

  const source = createDataSource()

  try {
    await source.initialize()

    await applyDatabasePragmas(source)

    dataSource = source
  } catch (error) {
    if (source.isInitialized) {
      try {
        await source.destroy()
      } catch (cleanupError) {
        databaseLogger.error('Failed to clean up connection:', cleanupError)
      }
    }

    throw error
  }
}

export const getDataSource = (): DataSource => {
  if (!dataSource?.isInitialized) {
    throw new Error('데이터베이스가 초기화되지 않았습니다.')
  }

  return dataSource
}

export const closeDatabase = async (): Promise<void> => {
  if (dataSource?.isInitialized) {
    await dataSource.destroy()
  }

  dataSource = null
}
