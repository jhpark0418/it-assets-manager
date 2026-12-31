import { reportRendererError } from './renderer-logger'

export const registerGlobalErrorHandlers = (): (() => void) => {
  const handleError = (event: ErrorEvent): void => {
    void reportRendererError('WINDOW_ERROR', event.error)
  }

  const handleUnhandledRejection = (event: PromiseRejectionEvent): void => {
    void reportRendererError('UNHANDLED_REJECTION', event.reason)
  }

  window.addEventListener('error', handleError)
  window.addEventListener('unhandledrejection', handleUnhandledRejection)

  return () => {
    window.removeEventListener('error', handleError)
    window.removeEventListener('unhandledrejection', handleUnhandledRejection)
  }
}
