export const RENDERER_ERROR_SOURCES = [
  'WINDOW_ERROR',
  'UNHANDLED_REJECTION',
  'REACT_ERROR_BOUNDARY'
] as const

export type RendererErrorSource = (typeof RENDERER_ERROR_SOURCES)[number]

export const RENDERER_ERROR_TYPES = [
  'Error',
  'TypeError',
  'ReferenceError',
  'RangeError',
  'SyntaxError',
  'UnknownError'
] as const

export type RendererErrorType = (typeof RENDERER_ERROR_TYPES)[number]

export interface RendererErrorRequest {
  source: RendererErrorSource
  errorType: RendererErrorType
}
