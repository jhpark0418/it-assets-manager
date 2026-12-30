import { getDataSource } from './database.lifecycle'

export const runDatabaseMigrations = async (): Promise<void> => {
  const dataSource = getDataSource()

  const migrations = await dataSource.runMigrations({
    transaction: 'all'
  })

  console.log(`[Database] Executed migrations: ${migrations.length}`)

  for (const migration of migrations) {
    console.log(`[Database] Migration executed: ${migration.name}`)
  }
}
