export const IPC_CHANNELS = {
  APP: {
    GET_VERSION: 'app:getVersion',
    GET_INFO: 'app:getInfo'
  },
  LOGGING: {
    REPORT_ERROR: 'logging:reportError'
  }
} as const
