import { useAppInfo } from '@renderer/hooks/useAppInfo'
import { APP_NAME } from '@shared/constants/app.constants'

function App(): React.JSX.Element {
  const appInfo = useAppInfo()

  return (
    <>
      <h1>{appInfo?.name ?? APP_NAME}</h1>
      <p>사내 IT 자산 관리 시스템</p>
      <p>version: {appInfo?.version ?? 'Loading...'}</p>
    </>
  )
}

export default App
