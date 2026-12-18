import type { API } from '@shared/ipc/api.contract'

export {}

declare global {
  interface Window {
    api: API
  }
}
