import type { AppInfoResponse } from '@shared/dtos/app-info.dto'
import { useEffect, useState } from 'react'

interface UseAppInfoResult {
  data: AppInfoResponse | null
  isLoading: boolean
  error: string | null
}

export const useAppInfo = (): UseAppInfoResult => {
  const [appInfo, setAppInfo] = useState<AppInfoResponse | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    window.api.app
      .getInfo()
      .then((result) => {
        if (result.success) {
          setAppInfo(result.data)
          return
        }

        console.error(result.error.message)
        setError(result.error.message)
      })
      .catch((error: unknown) => {
        console.error('IPC 통신 오류: ', error)
        setError('IPC 통신 오류가 발생했습니다.')
      })
      .finally(() => {
        setIsLoading(false)
      })
  }, [])

  return {
    data: appInfo,
    isLoading,
    error
  }
}
