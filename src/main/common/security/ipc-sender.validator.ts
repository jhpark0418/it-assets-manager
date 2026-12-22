import type { IpcMainInvokeEvent, WebContents } from 'electron'

const trustedRenderers = new WeakMap<WebContents, string>()

export const registerTrustedRenderer = (webContents: WebContents, url: string): void => {
  trustedRenderers.set(webContents, url)
}

export const isTrustedIpcSender = (event: IpcMainInvokeEvent): boolean => {
  try {
    if (event.sender.isDestroyed()) return false

    const trustedUrl = trustedRenderers.get(event.sender)

    if (!trustedUrl) return false

    if (event.senderFrame === null) return false

    if (event.senderFrame !== event.sender.mainFrame) return false

    if (normalizeUrl(trustedUrl) !== normalizeUrl(event.senderFrame.url)) return false

    const parsedTrustedUrl = new URL(trustedUrl)

    if (parsedTrustedUrl.protocol === 'file:') {
      return true
    }

    if (parsedTrustedUrl.protocol === 'http:' || parsedTrustedUrl.protocol === 'https:') {
      return event.senderFrame.origin === parsedTrustedUrl.origin
    }

    return false
  } catch (error) {
    console.error(error)
    return false
  }
}

const normalizeUrl = (url: string): string => {
  const parsedUrl = new URL(url)
  parsedUrl.hash = ''
  return parsedUrl.href
}
