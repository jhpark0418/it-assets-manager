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
import { SoftwareLicense } from './software-license.entity'
import { Asset } from '@main/modules/assets/entities/asset.entity'
import { Employee } from '@main/modules/employees/entities/employee.entity'

@Entity('software_license_assignments')
@Check(
  'ck_software_license_assignments_target',
  '(asset_id IS NOT NULL) <> (employee_id IS NOT NULL)'
)
@Index('idx_software_license_assignments_license_id', ['licenseId'])
@Index('idx_software_license_assignments_asset_id', ['assetId'])
@Index('idx_software_license_assignments_employee_id', ['employeeId'])
@Index('uq_software_license_assignments_asset', ['licenseId', 'assetId'], {
  unique: true,
  where: 'asset_id IS NOT NULL'
})
@Index('uq_software_license_assignments_employee', ['licenseId', 'employeeId'], {
  unique: true,
  where: 'employee_id IS NOT NULL'
})
export class SoftwareLicenseAssignment {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number

  @Column({ type: 'integer', nullable: false, name: 'license_id' })
  licenseId!: number

  @Column({ type: 'integer', nullable: true, name: 'asset_id' })
  assetId!: number | null

  @Column({ type: 'integer', nullable: true, name: 'employee_id' })
  employeeId!: number | null

  @Column({ type: 'text', nullable: true, name: 'assigned_date' })
  assignedDate!: string | null

  @Column({ type: 'text', nullable: true })
  note!: string | null

  @ManyToOne(() => SoftwareLicense, (license) => license.licenseAssignments, {
    nullable: false,
    onDelete: 'RESTRICT',
    onUpdate: 'RESTRICT'
  })
  @JoinColumn({
    name: 'license_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'fk_software_license_assignments_license_id'
  })
  license!: Relation<SoftwareLicense>

  @ManyToOne(() => Asset, (asset) => asset.licenseAssignments, {
    nullable: true,
    onDelete: 'RESTRICT',
    onUpdate: 'RESTRICT'
  })
  @JoinColumn({
    name: 'asset_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'fk_software_license_assignments_asset_id'
  })
  asset!: Relation<Asset> | null

  @ManyToOne(() => Employee, (employee) => employee.licenseAssignments, {
    nullable: true,
    onDelete: 'RESTRICT',
    onUpdate: 'RESTRICT'
  })
  @JoinColumn({
    name: 'employee_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'fk_software_license_assignments_employee_id'
  })
  employee!: Relation<Employee> | null
}
