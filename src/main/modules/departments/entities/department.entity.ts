import { AssetAssignment } from '@main/modules/assignments/entities/asset-assignment.entity'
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

@Entity('departments')
@Check('ck_departments_name', "trim(name) <> ''")
@Check('ck_departments_parent_id', 'parent_id IS NULL OR parent_id <> id')
@Index('idx_departments_parent_id', ['parentId'])
@Index('uq_departments_root_name', ['name'], {
  unique: true,
  where: 'parent_id IS NULL'
})
@Index('uq_departments_parent_id_name', ['parentId', 'name'], {
  unique: true,
  where: 'parent_id IS NOT NULL'
})
export class Department {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number

  @Column({ type: 'text' })
  name!: string

  @Column({ type: 'integer', name: 'parent_id', nullable: true })
  parentId!: number | null

  @ManyToOne(() => Department, (department) => department.children, {
    nullable: true,
    onDelete: 'RESTRICT',
    onUpdate: 'RESTRICT'
  })
  @JoinColumn({
    name: 'parent_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'fk_departments_parent_id'
  })
  parent!: Relation<Department> | null

  @OneToMany(() => Department, (department) => department.parent)
  children!: Relation<Department[]>

  @OneToMany(() => Employee, (employee) => employee.department)
  employees!: Relation<Employee[]>

  @OneToMany(() => AssetAssignment, (assetAssignment) => assetAssignment.department)
  assetAssignments!: Relation<AssetAssignment[]>
}
