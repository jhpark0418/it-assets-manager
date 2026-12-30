import { Check, Column, Entity, Index, OneToMany, PrimaryGeneratedColumn } from 'typeorm'
import type { Relation } from 'typeorm'
import { Asset } from './asset.entity'

@Entity('asset_types')
@Check('ck_asset_types_name', "trim(name) <> ''")
@Check('ck_asset_types_has_hardware', 'has_hardware IN (0, 1)')
@Index('uq_asset_types_name', ['name'], { unique: true })
export class AssetType {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number

  @Column({ type: 'text', nullable: false })
  name!: string

  @Column({
    type: 'integer',
    name: 'has_hardware',
    transformer: {
      to: (value: boolean): number => (value ? 1 : 0),
      from: (value: number): boolean => value === 1
    }
  })
  hasHardware!: boolean

  @OneToMany(() => Asset, (asset) => asset.assetType)
  assets!: Relation<Asset[]>
}
