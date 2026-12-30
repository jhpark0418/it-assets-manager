import type { MemoryDetail, StorageDetail } from '@main/modules/assets/types/asset-hardware.types'

export interface ComponentDetail {
  manufacturer?: string
  model?: string
  description?: string
}

export type ComponentChangeDetail = ComponentDetail | MemoryDetail | StorageDetail
