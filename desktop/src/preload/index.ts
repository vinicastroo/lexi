import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { CHANNELS } from './channels'
import type { EngineStatus, LexiBridge } from './index.d'

const bridge: LexiBridge = {
  getConfig: () => ipcRenderer.invoke(CHANNELS.getConfig),

  onEngineStatus(listener) {
    let pushed = false
    const handler = (_event: IpcRendererEvent, status: EngineStatus) => {
      pushed = true
      listener(status)
    }
    ipcRenderer.on(CHANNELS.engineStatus, handler)
    // Deliver the current status too, so a late subscriber never misses `ready`.
    void ipcRenderer.invoke(CHANNELS.getEngineStatus).then((status: EngineStatus) => {
      if (!pushed) listener(status)
    })
    return () => {
      ipcRenderer.removeListener(CHANNELS.engineStatus, handler)
    }
  },

  restartEngine: () => ipcRenderer.invoke(CHANNELS.restartEngine),
  openExternal: (url) => ipcRenderer.invoke(CHANNELS.openExternal, url),
}

contextBridge.exposeInMainWorld('lexi', bridge)
