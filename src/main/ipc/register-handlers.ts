import { registerAppHandlers } from '@main/ipc/handlers/app.handler'
import { registerLoggingHandlers } from '@main/ipc/handlers/logging.handler'

export const registerIpcHandlers = (): void => {
  registerAppHandlers()
  registerLoggingHandlers()
}
