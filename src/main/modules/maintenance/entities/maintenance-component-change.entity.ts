import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn
} from 'typeorm'
import type { Relation } from 'typeorm'
import { MaintenanceLog } from './maintenance-log.entity'
import type { ComponentChangeDetail } from '../types/maintenance-component-change.types'

export type ComponentType = 'CPU' | 'RAM' | 'SSD' | 'HDD' | 'GPU' | 'MOTHERBOARD' | 'PSU' | 'OTHER'

export type ComponentChangeType = 'ADD' | 'REMOVE' | 'REPLACE'

@Entity('maintenance_component_changes')
@Check(
  'ck_maintenance_component_changes_component',
  "component_type IN ('CPU', 'RAM', 'SSD', 'HDD', 'GPU', 'MOTHERBOARD', 'PSU', 'OTHER')"
)
@Check('ck_maintenance_component_changes_change', "change_type IN ('ADD', 'REMOVE', 'REPLACE')")
@Check(
  'ck_maintenance_component_changes_details',
  `(
    change_type = 'ADD'
    AND before_detail IS NULL
    AND after_detail IS NOT NULL
  ) OR (
    change_type = 'REMOVE'
    AND before_detail IS NOT NULL
    AND after_detail IS NULL
  ) OR (
    change_type = 'REPLACE'
    AND before_detail IS NOT NULL
    AND after_detail IS NOT NULL
  )`
)
@Check(
  'ck_maintenance_component_changes_before_detail',
  `CASE
    WHEN before_detail IS NULL THEN 1
    WHEN json_valid(before_detail) THEN json_type(before_detail) = 'object'
    ELSE 0
  END`
)
@Check(
  'ck_maintenance_component_changes_after_detail',
  `CASE
    WHEN after_detail IS NULL THEN 1
    WHEN json_valid(after_detail) THEN json_type(after_detail) = 'object'
    ELSE 0
  END`
)
@Index('idx_maintenance_component_changes_maintenance_id', ['maintenanceId'])
export class MaintenanceComponentChange {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number

  @Column({ type: 'integer', nullable: false, name: 'maintenance_id' })
  maintenanceId!: number

  @Column({ type: 'text', nullable: false, name: 'component_type' })
  componentType!: ComponentType

  @Column({ type: 'text', nullable: false, name: 'change_type' })
  changeType!: ComponentChangeType

  @Column({ type: 'simple-json', nullable: true, name: 'before_detail' })
  beforeDetail!: ComponentChangeDetail | null

  @Column({ type: 'simple-json', nullable: true, name: 'after_detail' })
  afterDetail!: ComponentChangeDetail | null

  @Column({ type: 'text', nullable: true })
  note!: string | null

  @ManyToOne(() => MaintenanceLog, (maintenanceLog) => maintenanceLog.componentChanges, {
    nullable: false,
    onDelete: 'RESTRICT',
    onUpdate: 'RESTRICT'
  })
  @JoinColumn({
    name: 'maintenance_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'fk_maintenance_component_changes_maintenance_id'
  })
  maintenanceLog!: Relation<MaintenanceLog>
}
