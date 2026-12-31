import { handleError } from '@main/common/errors/error-handler'
import { isTrustedIpcSender } from '@main/common/security/ipc-sender.validator'
import { ERROR_CODES } from '@shared/errors/error-codes'
import { failure, success } from '@shared/ipc/ipc-result'
import type { ApiResult } from '@shared/ipc/ipc.types'
import type { IpcMainInvokeEvent } from 'electron'

export const withIpcHandler = <T, Args extends unknown[]>(
  handler: (...args: Args) => T | Promise<T>
): ((event: IpcMainInvokeEvent, ...args: Args) => Promise<ApiResult<T>>) => {
  return async (event, ...args) => {
    try {
      if (!isTrustedIpcSender(event)) {
        return failure(ERROR_CODES.FORBIDDEN, '허용되지 않은 접근입니다.')
      }

      const data = await handler(...args)
      return success(data)
    } catch (error) {
      return handleError(error)
    }
  }
}
