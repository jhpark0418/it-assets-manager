import { APP_NAME } from '@shared/constants/app.constants'
import { useEffect, useState } from 'react'

function App(): React.JSX.Element {
  const appName = APP_NAME
  const [version, setVersion] = useState<string>('')

  useEffect(() => {
    window.api.app.getVersion().then((result) => setVersion(result))
  }, [])

  return (
    <>
      <h1>{appName}</h1>
      <p>사내 IT 자산 관리 시스템</p>
      <p>version: {version}</p>
    </>
  )
}

export default App
