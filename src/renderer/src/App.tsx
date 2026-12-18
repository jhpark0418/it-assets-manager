import { useEffect, useState } from 'react'

function App(): React.JSX.Element {
  const appName = window.api.appName
  const [version, setVersion] = useState<string>('')

  useEffect(() => {
    window.api.getAppVersion().then((result) => setVersion(result))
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
