import { Check, Column, Entity, JoinColumn, OneToOne, PrimaryColumn } from 'typeorm'
import type { Relation } from 'typeorm'
import { Asset } from './asset.entity'
import type { MemoryDetail, StorageDetail } from '../types/asset-hardware.types'

@Entity('asset_hardware')
@Check('ck_asset_hardware_ram_gb', "ram_gb IS NULL OR (typeof(ram_gb) = 'integer' AND ram_gb >= 0)")
@Check('ck_asset_hardware_ssd_gb', "ssd_gb IS NULL OR (typeof(ssd_gb) = 'integer' AND ssd_gb >= 0)")
@Check('ck_asset_hardware_hdd_gb', "hdd_gb IS NULL OR (typeof(hdd_gb) = 'integer' AND hdd_gb >= 0)")
@Check(
  'ck_asset_hardware_ram_detail',
  `CASE
    WHEN ram_detail IS NULL THEN 1
    WHEN json_valid(ram_detail) THEN json_type(ram_detail) = 'array'
    ELSE 0
  END`
)
@Check(
  'ck_asset_hardware_storage_detail',
  `CASE
    WHEN storage_detail IS NULL THEN 1
    WHEN json_valid(storage_detail) THEN json_type(storage_detail) = 'array'
    ELSE 0
  END`
)
export class AssetHardware {
  @PrimaryColumn({ type: 'integer', name: 'asset_id' })
  assetId!: number

  @Column({ type: 'text', nullable: true })
  cpu!: string | null

  @Column({ type: 'text', nullable: true })
  gpu!: string | null

  @Column({ type: 'integer', nullable: true, name: 'ram_gb' })
  ramGb!: number | null

  @Column({ type: 'simple-json', nullable: true, name: 'ram_detail' })
  ramDetail!: MemoryDetail[] | null

  @Column({ type: 'integer', nullable: true, name: 'ssd_gb' })
  ssdGb!: number | null

  @Column({ type: 'integer', nullable: true, name: 'hdd_gb' })
  hddGb!: number | null

  @Column({ type: 'simple-json', nullable: true, name: 'storage_detail' })
  storageDetail!: StorageDetail[] | null

  @Column({ type: 'text', nullable: true })
  os!: string | null

  @Column({ type: 'text', nullable: true, name: 'ip_address' })
  ipAddress!: string | null

  @Column({ type: 'text', nullable: true, name: 'mac_address' })
  macAddress!: string | null

  @OneToOne(() => Asset, (asset) => asset.hardware, {
    nullable: false,
    onDelete: 'RESTRICT',
    onUpdate: 'RESTRICT'
  })
  @JoinColumn({
    name: 'asset_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'fk_asset_hardware_asset_id'
  })
  asset!: Relation<Asset>
}
