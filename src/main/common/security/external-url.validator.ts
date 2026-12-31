import { ALLOWED_EXTERNAL_ORIGINS } from '@main/config/security.config'
import { logger } from '@main/common/logging/logger'

const securityLogger = logger.scope('Security')

export const isAllowedExternalUrl = (url: string): boolean => {
  try {
    const parsedUrl = new URL(url)

    if (parsedUrl.protocol !== 'https:') return false

    if (parsedUrl.username !== '') return false

    if (parsedUrl.password !== '') return false

    if (!ALLOWED_EXTERNAL_ORIGINS.includes(parsedUrl.origin)) return false

    return true
  } catch {
    securityLogger.warn('External URL validation failed')
    return false
  }
}
