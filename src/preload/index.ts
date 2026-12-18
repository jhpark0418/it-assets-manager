import { contextBridge, ipcRenderer } from 'electron'

// Custom APIs for renderer
const api = {
  appName: 'IT Assets Manager',
  getAppVersion: () => ipcRenderer.invoke('app:getVersion')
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
