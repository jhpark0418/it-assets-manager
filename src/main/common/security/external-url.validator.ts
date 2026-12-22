import { ALLOWED_EXTERNAL_ORIGINS } from '@main/config/security.config'

export const isAllowedExternalUrl = (url: string): boolean => {
  try {
    const parsedUrl = new URL(url)

    if (parsedUrl.protocol !== 'https:') return false

    if (parsedUrl.username !== '') return false

    if (parsedUrl.password !== '') return false

    if (!ALLOWED_EXTERNAL_ORIGINS.includes(parsedUrl.origin)) return false

    return true
  } catch (e) {
    console.error(e)
    return false
  }
}
