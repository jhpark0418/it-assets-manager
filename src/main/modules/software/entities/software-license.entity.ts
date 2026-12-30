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
import { SoftwareProduct } from './software-product.entity'
import { SoftwareAccount } from './software-account.entity'
import { SoftwareLicenseAssignment } from './software-license-assignment.entity'

export type LicenseType = 'RETAIL' | 'SUBSCRIPTION' | 'OTHER'

@Entity('software_licenses')
@Check('ck_software_licenses_type', "license_type IN ('RETAIL', 'SUBSCRIPTION', 'OTHER')")
@Check(
  'ck_software_licenses_key_suffix',
  "key_suffix IS NULL OR (length(key_suffix) = 5 AND key_suffix NOT GLOB '*[^A-Z0-9]*')"
)
@Index('idx_software_licenses_product_id', ['productId'])
@Index('idx_software_licenses_account_id', ['accountId'])
export class SoftwareLicense {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number

  @Column({ type: 'integer', nullable: false, name: 'product_id' })
  productId!: number

  @Column({ type: 'integer', nullable: true, name: 'account_id' })
  accountId!: number | null

  @Column({ type: 'text', nullable: false, name: 'license_type' })
  licenseType!: LicenseType

  @Column({ type: 'text', nullable: true, name: 'key_suffix' })
  keySuffix!: string | null

  @Column({ type: 'text', nullable: true, name: 'expiry_date' })
  expiryDate!: string | null

  @Column({ type: 'text', nullable: true })
  note!: string | null

  @ManyToOne(() => SoftwareProduct, (product) => product.licenses, {
    nullable: false,
    onDelete: 'RESTRICT',
    onUpdate: 'RESTRICT'
  })
  @JoinColumn({
    name: 'product_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'fk_software_licenses_product_id'
  })
  softwareProduct!: Relation<SoftwareProduct>

  @ManyToOne(() => SoftwareAccount, (account) => account.licenses, {
    nullable: true,
    onDelete: 'RESTRICT',
    onUpdate: 'RESTRICT'
  })
  @JoinColumn({
    name: 'account_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'fk_software_licenses_account_id'
  })
  softwareAccount!: Relation<SoftwareAccount> | null

  @OneToMany(() => SoftwareLicenseAssignment, (licenseAssignments) => licenseAssignments.license)
  licenseAssignments!: Relation<SoftwareLicenseAssignment[]>
}
