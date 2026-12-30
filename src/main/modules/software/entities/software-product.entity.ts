import { Check, Column, Entity, Index, OneToMany, PrimaryGeneratedColumn } from 'typeorm'
import type { Relation } from 'typeorm'
import { SoftwareLicense } from './software-license.entity'

@Entity('software_products')
@Check('ck_software_products_name', "trim(name) <> ''")
@Index('uq_software_products_identity', { synchronize: false })
export class SoftwareProduct {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number

  @Column({ type: 'text', nullable: false })
  name!: string

  @Column({ type: 'text', nullable: true })
  version!: string | null

  @Column({ type: 'text', nullable: true })
  manufacturer!: string | null

  @OneToMany(() => SoftwareLicense, (license) => license.softwareProduct)
  licenses!: Relation<SoftwareLicense[]>
}
