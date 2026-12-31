import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { registerGlobalErrorHandlers } from '@renderer/common/logging/global-error-handler'
import { ErrorBoundary } from '@renderer/common/components/ErrorBoundary'

const unregisterGlobalErrorHandlers = registerGlobalErrorHandlers()

if (import.meta.hot) {
  import.meta.hot.dispose(unregisterGlobalErrorHandlers)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
)
