import { contextBridge } from 'electron'
import { appApi } from '@preload/apis/app.api'
import { API } from '@shared/ipc/api.contract'

// Custom APIs for renderer
const api: API = {
  app: appApi
}

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.api = api
}
