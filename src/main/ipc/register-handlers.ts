import { registerAppHandlers } from '@main/ipc/handlers/app.handler'

export const registerIpcHandlers = (): void => {
  registerAppHandlers()
}
