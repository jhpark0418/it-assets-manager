import type { DataSource } from 'typeorm'

export const applyDatabasePragmas = async (dataSource: DataSource): Promise<void> => {
  // 운영 설정 적용
  await dataSource.query(`PRAGMA busy_timeout = 5000;`)
  await dataSource.query(`PRAGMA journal_mode = WAL;`)
  await dataSource.query(`PRAGMA synchronous = FULL;`)
  await dataSource.query(`PRAGMA foreign_keys = ON;`)
}
