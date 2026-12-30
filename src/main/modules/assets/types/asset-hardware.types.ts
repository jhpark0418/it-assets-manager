export interface MemoryDetail {
  slot?: string
  manufacturer?: string
  model?: string
  type?: string
  capacityGb: number
  speedMhz?: number
}

export type StorageType = 'SSD' | 'HDD'

export type StorageInterface = 'SATA' | 'NVME' | 'SAS' | 'USB' | 'OTHER'

export interface StorageDetail {
  type: StorageType
  manufacturer?: string
  model?: string
  capacityGb: number
  interface?: StorageInterface
  formFactor?: string
}
