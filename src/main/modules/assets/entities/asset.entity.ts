import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn
} from 'typeorm'
import type { Relation } from 'typeorm'
import { AssetType } from './asset-type.entity'
import { AssetHardware } from './asset-hardware.entity'
import { AssetAssignment } from '@main/modules/assignments/entities/asset-assignment.entity'
import { SoftwareLicenseAssignment } from '@main/modules/software/entities/software-license-assignment.entity'
import { MaintenanceLog } from '@main/modules/maintenance/entities/maintenance-log.entity'

export type AssetStatus =
  | 'REGISTERED'
  | 'PREPARING'
  | 'AVAILABLE'
  | 'IN_USE'
  | 'RETURNED'
  | 'UNDER_REPAIR'
  | 'DISPOSED'
  | 'LOST'

@Entity('assets')
@Check('ck_assets_asset_no', "trim(asset_no) <> ''")
@Check(
  'ck_assets_status',
  "status IN ('REGISTERED', 'PREPARING', 'AVAILABLE', 'IN_USE', 'RETURNED', 'UNDER_REPAIR', 'DISPOSED', 'LOST')"
)
@Check(
  'ck_assets_dates',
  'purchase_date IS NULL OR disposal_date IS NULL OR disposal_date >= purchase_date'
)
@Index('uq_assets_asset_no', ['assetNo'], { unique: true })
@Index('idx_assets_asset_type_id', ['assetTypeId'])
export class Asset {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number

  @Column({ type: 'text', nullable: false, name: 'asset_no' })
  assetNo!: string

  @Column({ type: 'integer', nullable: false, name: 'asset_type_id' })
  assetTypeId!: number

  @Column({ type: 'text', nullable: true })
  manufacturer!: string | null

  @Column({ type: 'text', nullable: true })
  model!: string | null

  @Column({ type: 'text', nullable: true, name: 'serial_no' })
  serialNo!: string | null

  @Column({ type: 'text', nullable: false, default: 'REGISTERED' })
  status!: AssetStatus

  @Column({ type: 'text', nullable: true, name: 'purchase_date' })
  purchaseDate!: string | null

  @Column({ type: 'text', nullable: true, name: 'disposal_date' })
  disposalDate!: string | null

  @Column({ type: 'text', nullable: true })
  note!: string | null

  @ManyToOne(() => AssetType, (assetType) => assetType.assets, {
    nullable: false,
    onDelete: 'RESTRICT',
    onUpdate: 'RESTRICT'
  })
  @JoinColumn({
    name: 'asset_type_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'fk_assets_asset_type_id'
  })
  assetType!: Relation<AssetType>

  @OneToOne(() => AssetHardware, (hardware) => hardware.asset)
  hardware!: Relation<AssetHardware> | null

  @OneToMany(() => AssetAssignment, (assetAssignment) => assetAssignment.asset)
  assetAssignments!: Relation<AssetAssignment[]>

  @OneToMany(() => SoftwareLicenseAssignment, (licenseAssignment) => licenseAssignment.asset)
  licenseAssignments!: Relation<SoftwareLicenseAssignment[]>

  @OneToMany(() => MaintenanceLog, (maintenanceLog) => maintenanceLog.asset)
  maintenanceLogs!: Relation<MaintenanceLog[]>
}
