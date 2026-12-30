import { Check, Column, Entity, Index, OneToMany, PrimaryGeneratedColumn } from 'typeorm'
import type { Relation } from 'typeorm'
import { SoftwareLicense } from './software-license.entity'

@Entity('software_accounts')
@Check('ck_software_accounts_provider', "trim(provider) <> ''")
@Check('ck_software_accounts_email', "trim(email) <> ''")
@Index('uq_software_accounts_identity', { synchronize: false })
export class SoftwareAccount {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number

  @Column({ type: 'text', nullable: false })
  provider!: string

  @Column({ type: 'text', nullable: false })
  email!: string

  @Column({ type: 'text', nullable: true })
  purpose!: string | null

  @Column({ type: 'text', nullable: true })
  note!: string | null

  @OneToMany(() => SoftwareLicense, (license) => license.softwareAccount)
  licenses!: Relation<SoftwareLicense[]>
}
