/** IPC channel names shared by the main process and the preload script. */
export const CHANNELS = {
  getConfig: 'lexi:get-config',
  getEngineStatus: 'lexi:engine-status:get',
  engineStatus: 'lexi:engine-status',
  restartEngine: 'lexi:engine-restart',
  openExternal: 'lexi:open-external',
} as const
