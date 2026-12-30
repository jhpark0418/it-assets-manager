import { Asset } from '@main/modules/assets/entities/asset.entity'
import { Employee } from '@main/modules/employees/entities/employee.entity'
import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn
} from 'typeorm'
import type { Relation } from 'typeorm'
import { MaintenanceComponentChange } from './maintenance-component-change.entity'

export type MaintenanceType = 'REPAIR' | 'PREPARATION' | 'COMPONENT_CHANGE' | 'OTHER'

export type MaintenanceStatus = 'REQUESTED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'

export type RepairType = 'INTERNAL' | 'EXTERNAL'

@Entity('maintenance_logs')
@Check(
  'ck_maintenance_logs_type',
  "maintenance_type IN ('REPAIR', 'PREPARATION', 'COMPONENT_CHANGE', 'OTHER')"
)
@Check(
  'ck_maintenance_logs_status',
  "status IN ('REQUESTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')"
)
@Check('ck_maintenance_logs_dates', 'completed_date IS NULL OR requested_date <= completed_date')
@Check('ck_maintenance_logs_completed', "(status = 'COMPLETED') = (completed_date IS NOT NULL)")
@Check(
  'ck_maintenance_logs_repair_type',
  "repair_type IS NULL OR repair_type IN ('INTERNAL', 'EXTERNAL')"
)
@Check('ck_maintenance_logs_vendor', "vendor_name IS NULL OR repair_type IS 'EXTERNAL'")
@Index('idx_maintenance_logs_asset_id', ['assetId'])
@Index('idx_maintenance_logs_requester_id', ['requesterId'])
@Index('idx_maintenance_logs_assignee_id', ['assigneeId'])
export class MaintenanceLog {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number

  @Column({ type: 'integer', nullable: false, name: 'asset_id' })
  assetId!: number

  @Column({ type: 'text', nullable: false, name: 'maintenance_type' })
  maintenanceType!: MaintenanceType

  @Column({ type: 'text', nullable: false, default: 'REQUESTED' })
  status!: MaintenanceStatus

  @Column({ type: 'text', nullable: false, name: 'requested_date' })
  requestedDate!: string

  @Column({ type: 'text', nullable: true, name: 'completed_date' })
  completedDate!: string | null

  @Column({ type: 'integer', nullable: true, name: 'requester_id' })
  requesterId!: number | null

  @Column({ type: 'integer', nullable: true, name: 'assignee_id' })
  assigneeId!: number | null

  @Column({ type: 'text', nullable: true })
  symptom!: string | null

  @Column({ type: 'text', nullable: true })
  cause!: string | null

  @Column({ type: 'text', nullable: true })
  action!: string | null

  @Column({ type: 'text', nullable: true, name: 'repair_type' })
  repairType!: RepairType | null

  @Column({ type: 'text', nullable: true, name: 'vendor_name' })
  vendorName!: string | null

  @Column({ type: 'text', nullable: true })
  note!: string | null

  @ManyToOne(() => Asset, (asset) => asset.maintenanceLogs, {
    nullable: false,
    onDelete: 'RESTRICT',
    onUpdate: 'RESTRICT'
  })
  @JoinColumn({
    name: 'asset_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'fk_maintenance_logs_asset_id'
  })
  asset!: Relation<Asset>

  @ManyToOne(() => Employee, (requester) => requester.requestedMaintenances, {
    nullable: true,
    onDelete: 'RESTRICT',
    onUpdate: 'RESTRICT'
  })
  @JoinColumn({
    name: 'requester_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'fk_maintenance_logs_requester_id'
  })
  requester!: Relation<Employee> | null

  @ManyToOne(() => Employee, (assignee) => assignee.assignedMaintenances, {
    nullable: true,
    onDelete: 'RESTRICT',
    onUpdate: 'RESTRICT'
  })
  @JoinColumn({
    name: 'assignee_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'fk_maintenance_logs_assignee_id'
  })
  assignee!: Relation<Employee> | null

  @OneToMany(() => MaintenanceComponentChange, (componentChange) => componentChange.maintenanceLog)
  componentChanges!: Relation<MaintenanceComponentChange[]>
}
