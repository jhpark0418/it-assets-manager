import { contextBridge } from 'electron'
import { appApi } from '@preload/apis/app.api'
import type { API } from '@shared/ipc/api.contract'
import { loggingApi } from '@preload/apis/logging.api'

// Custom APIs for renderer
const api: API = {
  app: appApi,
  logging: loggingApi
}

if (!process.contextIsolated) {
  throw new Error('[Preload] Context Isolation이 활성화되어 있어야 합니다.')
}

contextBridge.exposeInMainWorld('api', api)
