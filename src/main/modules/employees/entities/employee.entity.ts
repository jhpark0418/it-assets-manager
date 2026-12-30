import { AssetAssignment } from '@main/modules/assignments/entities/asset-assignment.entity'
import { Department } from '@main/modules/departments/entities/department.entity'
import { MaintenanceLog } from '@main/modules/maintenance/entities/maintenance-log.entity'
import { SoftwareLicenseAssignment } from '@main/modules/software/entities/software-license-assignment.entity'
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

export type EmployeeStatus = 'ACTIVE' | 'RESIGNED'

@Entity('employees')
@Check('ck_employees_name', "trim(name) <> ''")
@Check('ck_employees_status', "status IN ('ACTIVE', 'RESIGNED')")
@Check(
  'ck_employees_dates',
  'hire_date IS NULL OR resignation_date IS NULL OR resignation_date >= hire_date'
)
@Check('ck_employees_resignation', "status <> 'ACTIVE' OR resignation_date IS NULL")
@Index('idx_employees_department_id', ['departmentId'])
export class Employee {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number

  @Column({ type: 'text', nullable: false })
  name!: string

  @Column({ type: 'integer', name: 'department_id', nullable: false })
  departmentId!: number

  @Column({ type: 'text', nullable: true })
  position!: string | null

  @Column({ type: 'text', nullable: false, default: 'ACTIVE' })
  status!: EmployeeStatus

  @Column({ type: 'text', name: 'hire_date', nullable: true })
  hireDate!: string | null

  @Column({ type: 'text', name: 'resignation_date', nullable: true })
  resignationDate!: string | null

  @Column({ type: 'text', nullable: true })
  note!: string | null

  @ManyToOne(() => Department, (department) => department.employees, {
    nullable: false,
    onDelete: 'RESTRICT',
    onUpdate: 'RESTRICT'
  })
  @JoinColumn({
    name: 'department_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'fk_employees_department_id'
  })
  department!: Relation<Department>

  @OneToMany(() => AssetAssignment, (assetAssignment) => assetAssignment.employee)
  assetAssignments!: Relation<AssetAssignment[]>

  @OneToMany(() => SoftwareLicenseAssignment, (licenseAssignment) => licenseAssignment.employee)
  licenseAssignments!: Relation<SoftwareLicenseAssignment[]>

  @OneToMany(() => MaintenanceLog, (maintenanceLog) => maintenanceLog.requester)
  requestedMaintenances!: Relation<MaintenanceLog[]>

  @OneToMany(() => MaintenanceLog, (maintenanceLog) => maintenanceLog.assignee)
  assignedMaintenances!: Relation<MaintenanceLog[]>
}
