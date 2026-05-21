import { contextBridge, ipcRenderer } from 'electron'

export type FilePayload = { path: string; content: string }
export type CloseAction = 'save' | 'discard' | 'cancel'

const api = {
  window: {
    minimize: () => ipcRenderer.invoke('window:minimize'),
    toggleMaximize: () => ipcRenderer.invoke('window:toggle-maximize') as Promise<boolean>,
    close: () => ipcRenderer.invoke('window:close'),
    isMaximized: () => ipcRenderer.invoke('window:is-maximized') as Promise<boolean>,
    onMaximizedChange: (cb: (maximized: boolean) => void) => {
      const handler = (_e: unknown, value: boolean) => cb(value)
      ipcRenderer.on('window:maximized', handler)
      return () => ipcRenderer.removeListener('window:maximized', handler)
    }
  },
  file: {
    openDialog: () => ipcRenderer.invoke('file:open-dialog') as Promise<FilePayload[] | null>,
    read: (filePath: string) => ipcRenderer.invoke('file:read', filePath) as Promise<FilePayload>,
    save: (payload: FilePayload) => ipcRenderer.invoke('file:save', payload) as Promise<{ path: string }>,
    saveAs: (payload: { content: string; defaultName?: string }) =>
      ipcRenderer.invoke('file:save-as-dialog', payload) as Promise<{ path: string } | null>,
    rename: (payload: { oldPath: string; newName: string }) =>
      ipcRenderer.invoke('file:rename', payload) as Promise<{ path: string }>,
    confirmCloseUnsaved: (fileName: string) =>
      ipcRenderer.invoke('file:confirm-close-unsaved', fileName) as Promise<CloseAction>,
    onOpenPaths: (cb: (paths: string[]) => void) => {
      const handler = (_e: unknown, paths: string[]) => cb(paths)
      ipcRenderer.on('files:open-paths', handler)
      return () => ipcRenderer.removeListener('files:open-paths', handler)
    },
    onNewTabRequest: (cb: () => void) => {
      const handler = () => cb()
      ipcRenderer.on('app:new-tab', handler)
      return () => ipcRenderer.removeListener('app:new-tab', handler)
    },
    openWith: (payload: { editor: string; path: string }) =>
      ipcRenderer.invoke('file:open-with', payload) as Promise<{ ok: boolean; error?: string }>,
    detectExternalEditors: () =>
      ipcRenderer.invoke('app:detect-editors') as Promise<
        Array<{ id: string; name: string; available: boolean }>
      >,
    importImage: (sourcePath: string) =>
      ipcRenderer.invoke('image:import', sourcePath) as Promise<{ url: string; relative: string | null } | null>,
    pickImage: () =>
      ipcRenderer.invoke('image:pick') as Promise<{ url: string; relative: string | null } | null>,
    importImageData: (payload: { data: ArrayBuffer; ext: string }) =>
      ipcRenderer.invoke('image:import-data', payload) as Promise<{ url: string; relative: string | null } | null>
  },
  exporter: {
    save: (payload: { content: string; defaultName: string }) =>
      ipcRenderer.invoke('export:dialog', payload) as Promise<{ path: string; format: string } | null>
  },
  appConfig: {
    get: () =>
      ipcRenderer.invoke('app:get-config') as Promise<{
        backgroundMode: boolean
        autoLaunch: boolean
        hotkey: string
      }>,
    set: (partial: { backgroundMode?: boolean; autoLaunch?: boolean; hotkey?: string }) =>
      ipcRenderer.invoke('app:set-config', partial) as Promise<{
        backgroundMode: boolean
        autoLaunch: boolean
        hotkey: string
      }>,
    quit: () => ipcRenderer.invoke('app:quit')
  },
  update: {
    check: (force?: boolean) =>
      ipcRenderer.invoke('app:check-update', force) as Promise<{
        currentVersion: string
        latestVersion: string | null
        hasUpdate: boolean
        url: string | null
        name: string | null
        error?: string
      }>,
    openExternal: (url: string) =>
      ipcRenderer.invoke('app:open-external', url) as Promise<boolean>
  },
  session: {
    load: () => ipcRenderer.invoke('session:load') as Promise<unknown>,
    save: (payload: unknown) => ipcRenderer.invoke('session:save', payload) as Promise<boolean>
  },
  ai: {
    getSettings: () =>
      ipcRenderer.invoke('ai:get-settings') as Promise<{ endpoint: string; apiKey: string; model: string }>,
    saveSettings: (s: { endpoint: string; apiKey: string; model: string }) =>
      ipcRenderer.invoke('ai:save-settings', s) as Promise<boolean>,
    complete: (payload: { prompt: string; system?: string }) =>
      ipcRenderer.invoke('ai:complete', payload) as Promise<{ ok: boolean; text?: string; error?: string }>
  },
  git: {
    status: (filePath: string) =>
      ipcRenderer.invoke('git:status', filePath) as Promise<
        { branch: string | null; dirty: boolean; tracked: boolean } | null
      >
  },
  fs: {
    readDir: (dirPath: string) =>
      ipcRenderer.invoke('fs:read-dir', dirPath) as Promise<{
        ok: boolean
        entries?: Array<{ name: string; path: string; isDir: boolean; isHidden: boolean }>
        error?: string
      }>,
    dirname: (p: string) => ipcRenderer.invoke('fs:dirname', p) as Promise<string>,
    exists: (p: string) => ipcRenderer.invoke('fs:exists', p) as Promise<boolean>
  }
}

contextBridge.exposeInMainWorld('prd', api)

export type PrdApi = typeof api
