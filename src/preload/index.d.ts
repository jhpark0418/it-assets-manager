export {}

declare global {
  interface Window {
    api: {
      appName: string
      getAppVersion: () => Promise<string>
    }
  }
}
