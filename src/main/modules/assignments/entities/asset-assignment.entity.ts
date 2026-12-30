import { Asset } from '@main/modules/assets/entities/asset.entity'
import { Department } from '@main/modules/departments/entities/department.entity'
import { Employee } from '@main/modules/employees/entities/employee.entity'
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

@Entity('asset_assignments')
@Check('ck_asset_assignments_target', '(employee_id IS NOT NULL) <> (department_id IS NOT NULL)')
@Check('ck_asset_assignments_dates', 'returned_date IS NULL OR assigned_date <= returned_date')
@Check('ck_asset_assignments_cancelled', 'is_cancelled IN (0, 1)')
@Index('idx_asset_assignments_asset_id', ['assetId'])
@Index('idx_asset_assignments_employee_id', ['employeeId'])
@Index('idx_asset_assignments_department_id', ['departmentId'])
@Index('uq_asset_assignments_active', ['assetId'], {
  unique: true,
  where: 'returned_date IS NULL AND is_cancelled = 0'
})
export class AssetAssignment {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number

  @Column({ type: 'integer', nullable: false, name: 'asset_id' })
  assetId!: number

  @Column({ type: 'integer', nullable: true, name: 'employee_id' })
  employeeId!: number | null

  @Column({ type: 'integer', nullable: true, name: 'department_id' })
  departmentId!: number | null

  @Column({ type: 'text', nullable: false, name: 'assigned_date' })
  assignedDate!: string

  @Column({ type: 'text', nullable: true, name: 'assignment_reason' })
  assignmentReason!: string | null

  @Column({ type: 'text', nullable: true, name: 'assignment_note' })
  assignmentNote!: string | null

  @Column({ type: 'text', nullable: true, name: 'returned_date' })
  returnedDate!: string | null

  @Column({ type: 'text', nullable: true, name: 'return_reason' })
  returnReason!: string | null

  @Column({ type: 'text', nullable: true, name: 'return_note' })
  returnNote!: string | null

  @Column({
    type: 'integer',
    nullable: false,
    name: 'is_cancelled',
    default: 0,
    transformer: {
      to: (value: boolean): number => (value ? 1 : 0),
      from: (value: number): boolean => value === 1
    }
  })
  isCancelled!: boolean

  @ManyToOne(() => Asset, (asset) => asset.assetAssignments, {
    nullable: false,
    onDelete: 'RESTRICT',
    onUpdate: 'RESTRICT'
  })
  @JoinColumn({
    name: 'asset_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'fk_asset_assignments_asset_id'
  })
  asset!: Relation<Asset>

  @ManyToOne(() => Employee, (employee) => employee.assetAssignments, {
    nullable: true,
    onDelete: 'RESTRICT',
    onUpdate: 'RESTRICT'
  })
  @JoinColumn({
    name: 'employee_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'fk_asset_assignments_employee_id'
  })
  employee!: Relation<Employee> | null

  @ManyToOne(() => Department, (department) => department.assetAssignments, {
    nullable: true,
    onDelete: 'RESTRICT',
    onUpdate: 'RESTRICT'
  })
  @JoinColumn({
    name: 'department_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'fk_asset_assignments_department_id'
  })
  department!: Relation<Department> | null
}
