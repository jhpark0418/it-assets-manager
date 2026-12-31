import { getDataSource } from './database.lifecycle'
import { logger } from '@main/common/logging/logger'

const databaseLogger = logger.scope('Database')

export const runDatabaseMigrations = async (): Promise<void> => {
  const dataSource = getDataSource()

  const migrations = await dataSource.runMigrations({
    transaction: 'all'
  })

  databaseLogger.info(`Executed migrations: ${migrations.length}`)

  for (const migration of migrations) {
    databaseLogger.info(`Migration executed: ${migration.name}`)
  }
}
