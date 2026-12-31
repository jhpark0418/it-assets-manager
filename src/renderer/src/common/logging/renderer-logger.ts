import { RENDERER_ERROR_TYPES } from '@shared/dtos/renderer-error.dto'
import type { RendererErrorSource, RendererErrorType } from '@shared/dtos/renderer-error.dto'

const getErrorType = (error: unknown): RendererErrorType => {
  if (!(error instanceof Error)) {
    return 'UnknownError'
  }

  return RENDERER_ERROR_TYPES.find((type) => type === error.name) ?? 'UnknownError'
}

export const reportRendererError = async (
  source: RendererErrorSource,
  error: unknown
): Promise<void> => {
  try {
    const result = await window.api.logging.reportError({
      source,
      errorType: getErrorType(error)
    })

    if (!result.success) {
      console.warn('Failed to report renderer error')
    }
  } catch {
    console.warn('Renderer logging IPC failed')
  }
}
