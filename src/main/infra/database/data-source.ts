import { DataSource } from 'typeorm'
import { getDatabasePath } from '@main/infra/database/database.config'
import { Department } from '@main/modules/departments/entities/department.entity'
import { Employee } from '@main/modules/employees/entities/employee.entity'
import { AssetType } from '@main/modules/assets/entities/asset-type.entity'
import { Asset } from '@main/modules/assets/entities/asset.entity'
import { AssetHardware } from '@main/modules/assets/entities/asset-hardware.entity'
import { AssetAssignment } from '@main/modules/assignments/entities/asset-assignment.entity'
import { SoftwareProduct } from '@main/modules/software/entities/software-product.entity'
import { SoftwareAccount } from '@main/modules/software/entities/software-account.entity'
import { SoftwareLicense } from '@main/modules/software/entities/software-license.entity'
import { SoftwareLicenseAssignment } from '@main/modules/software/entities/software-license-assignment.entity'
import { MaintenanceLog } from '@main/modules/maintenance/entities/maintenance-log.entity'
import { MaintenanceComponentChange } from '@main/modules/maintenance/entities/maintenance-component-change.entity'
import { InitialSchema1798505962798 } from '@main/infra/database/migrations/1798505962798-InitialSchema'
import { ConvertDetailFieldsToJson1798589639801 } from '@main/infra/database/migrations/1798589639801-ConvertDetailFieldsToJson'

export const createDataSource = (): DataSource => {
  const dataSource = new DataSource({
    type: 'better-sqlite3',
    database: getDatabasePath(),
    entities: [
      Department,
      Employee,
      AssetType,
      Asset,
      AssetHardware,
      AssetAssignment,
      SoftwareProduct,
      SoftwareAccount,
      SoftwareLicense,
      SoftwareLicenseAssignment,
      MaintenanceLog,
      MaintenanceComponentChange
    ],
    migrations: [InitialSchema1798505962798, ConvertDetailFieldsToJson1798589639801],
    synchronize: false,
    migrationsRun: false,
    logging: false
  })

  return dataSource
}
