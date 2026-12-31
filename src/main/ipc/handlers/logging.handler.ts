import { logger } from '@main/common/logging/logger'
import { RENDERER_ERROR_SOURCES, RENDERER_ERROR_TYPES } from '@shared/dtos/renderer-error.dto'
import type { RendererErrorRequest } from '@shared/dtos/renderer-error.dto'
import { IPC_CHANNELS } from '@shared/ipc/channels'
import { ipcMain } from 'electron'
import { withIpcHandler } from '@main/ipc/wrappers/ipc-handler.wrapper'
import { AppError } from '@main/common/errors/app.error'
import { ERROR_CODES } from '@shared/errors/error-codes'

const isRendererErrorRequest = (request: unknown): request is RendererErrorRequest => {
  if (typeof request !== 'object' || request === null) {
    return false
  }

  if (!('source' in request) || !('errorType' in request)) {
    return false
  }

  return (
    RENDERER_ERROR_SOURCES.some((source) => source === request.source) &&
    RENDERER_ERROR_TYPES.some((errorType) => errorType === request.errorType)
  )
}

const rendererLogger = logger.scope('Renderer')

export const registerLoggingHandlers = (): void => {
  ipcMain.handle(
    IPC_CHANNELS.LOGGING.REPORT_ERROR,
    withIpcHandler((request: unknown): void => {
      if (!isRendererErrorRequest(request)) {
        throw new AppError(ERROR_CODES.INVALID_INPUT, '잘못된 오류 보고 요청입니다.')
      }

      rendererLogger.error(`${request.source}: ${request.errorType}`)
    })
  )
}
