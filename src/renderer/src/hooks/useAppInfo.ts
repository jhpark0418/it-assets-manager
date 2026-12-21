import type { AppInfoResponse } from '@shared/dtos/app-info.dto'
import { useEffect, useState } from 'react'

export const useAppInfo = (): AppInfoResponse | null => {
  const [appInfo, setAppInfo] = useState<AppInfoResponse | null>(null)

  useEffect(() => {
    window.api.app.getInfo().then((result) => setAppInfo(result))
  }, [])

  return appInfo
}
