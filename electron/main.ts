import { app, BrowserWindow, ipcMain, dialog, Menu, shell, Tray, nativeImage, globalShortcut } from 'electron'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import fs from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { marked } from 'marked'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

process.env.APP_ROOT = path.join(__dirname, '..')
const VITE_DEV_SERVER_URL = process.env.VITE_DEV_SERVER_URL
const RENDERER_DIST = path.join(process.env.APP_ROOT, 'dist')
const MAIN_DIST = path.join(process.env.APP_ROOT, 'dist-electron')

let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null
let isQuitting = false
const openOnReady: string[] = []

const APP_CONFIG_PATH = path.join(app.getPath('userData'), 'prd-editor-config.json')

interface AppConfig {
  backgroundMode: boolean
  autoLaunch: boolean
  hotkey: string
}

const DEFAULT_CONFIG: AppConfig = {
  backgroundMode: false,
  autoLaunch: false,
  hotkey: 'Alt+N'
}

async function loadConfig(): Promise<AppConfig> {
  try {
    const raw = await fs.readFile(APP_CONFIG_PATH, 'utf-8')
    return { ...DEFAULT_CONFIG, ...JSON.parse(raw) }
  } catch {
    return { ...DEFAULT_CONFIG }
  }
}

async function saveConfig(cfg: AppConfig): Promise<void> {
  try {
    await fs.writeFile(APP_CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf-8')
  } catch (err) {
    console.error('Falha ao salvar config', err)
  }
}

let cachedConfig: AppConfig = { ...DEFAULT_CONFIG }

function applyAutoLaunch(enabled: boolean) {
  if (process.platform !== 'win32' && process.platform !== 'darwin') return
  try {
    app.setLoginItemSettings({
      openAtLogin: enabled,
      args: enabled ? ['--background'] : []
    })
  } catch (err) {
    console.error('Falha ao aplicar auto-launch', err)
  }
}

function registerHotkey(accelerator: string) {
  try {
    globalShortcut.unregisterAll()
    if (!accelerator) return
    const ok = globalShortcut.register(accelerator, () => {
      showOrCreateWindow()
    })
    if (!ok) console.warn('Falha ao registrar atalho global', accelerator)
  } catch (err) {
    console.error('Erro registrando hotkey', err)
  }
}

function showOrCreateWindow() {
  if (!mainWindow) {
    createWindow()
    return
  }
  if (mainWindow.isMinimized()) mainWindow.restore()
  if (!mainWindow.isVisible()) mainWindow.show()
  mainWindow.focus()
}

function ensureTray() {
  if (tray) return
  const iconPath = resolveIconPath()
  const image = iconPath ? nativeImage.createFromPath(iconPath) : nativeImage.createEmpty()
  tray = new Tray(image.isEmpty() ? nativeImage.createEmpty() : image.resize({ width: 16, height: 16 }))
  tray.setToolTip('PRD Editor')
  const menu = Menu.buildFromTemplate([
    { label: 'Abrir PRD Editor', click: () => showOrCreateWindow() },
    { type: 'separator' },
    {
      label: 'Sair',
      click: () => {
        isQuitting = true
        app.quit()
      }
    }
  ])
  tray.setContextMenu(menu)
  tray.on('click', () => showOrCreateWindow())
  tray.on('double-click', () => showOrCreateWindow())
}

function destroyTray() {
  tray?.destroy()
  tray = null
}

function isMarkdownArg(arg: string): boolean {
  if (!arg) return false
  if (arg.startsWith('-')) return false
  const lower = arg.toLowerCase()
  return lower.endsWith('.md') || lower.endsWith('.markdown') || lower.endsWith('.txt')
}

function captureFileArgs(argv: string[]): string[] {
  return argv.slice(1).filter(isMarkdownArg)
}

function resolveIconPath(): string | undefined {
  const candidates = [
    path.join(process.env.APP_ROOT!, 'build', 'icon.ico'),
    path.join(process.env.APP_ROOT!, 'build', 'icon.png'),
    path.join(process.resourcesPath ?? '', 'icon.png')
  ]
  return candidates.find((p) => p && existsSync(p))
}

function createWindow() {
  const iconPath = resolveIconPath()
  mainWindow = new BrowserWindow({
    width: 1100,
    height: 720,
    minWidth: 520,
    minHeight: 360,
    title: 'PRD Editor',
    backgroundColor: '#1f1f1f',
    autoHideMenuBar: true,
    frame: false,
    ...(iconPath ? { icon: iconPath } : {}),
    webPreferences: {
      preload: path.join(MAIN_DIST, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  Menu.setApplicationMenu(null)

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show()
    if (openOnReady.length) {
      mainWindow?.webContents.send('files:open-paths', openOnReady.splice(0))
    }
  })

  mainWindow.on('maximize', () => mainWindow?.webContents.send('window:maximized', true))
  mainWindow.on('unmaximize', () => mainWindow?.webContents.send('window:maximized', false))

  mainWindow.on('close', (event) => {
    if (!isQuitting && cachedConfig.backgroundMode) {
      event.preventDefault()
      mainWindow?.hide()
      ensureTray()
    }
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  if (VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(VITE_DEV_SERVER_URL)
  } else {
    mainWindow.loadFile(path.join(RENDERER_DIST, 'index.html'))
  }
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', (_event, argv) => {
    const files = captureFileArgs(argv)
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
      if (files.length) mainWindow.webContents.send('files:open-paths', files)
    } else if (files.length) {
      openOnReady.push(...files)
    }
  })

  app.on('open-file', (event, p) => {
    event.preventDefault()
    if (mainWindow) {
      mainWindow.webContents.send('files:open-paths', [p])
    } else {
      openOnReady.push(p)
    }
  })

  app.whenReady().then(async () => {
    cachedConfig = await loadConfig()
    openOnReady.push(...captureFileArgs(process.argv))

    const startedAtLogin = process.argv.includes('--background')

    if (cachedConfig.backgroundMode) {
      ensureTray()
      if (!startedAtLogin) {
        createWindow()
      }
    } else {
      createWindow()
    }

    registerHotkey(cachedConfig.hotkey)

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })
}

app.on('before-quit', () => {
  isQuitting = true
})

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
})

app.on('window-all-closed', () => {
  if (cachedConfig.backgroundMode) return
  if (process.platform !== 'darwin') app.quit()
})

ipcMain.handle('window:minimize', () => {
  const win = BrowserWindow.getFocusedWindow() ?? mainWindow
  win?.minimize()
})
ipcMain.handle('window:toggle-maximize', () => {
  const win = BrowserWindow.getFocusedWindow() ?? mainWindow
  if (!win) return false
  if (win.isMaximized()) win.unmaximize()
  else win.maximize()
  return win.isMaximized()
})
ipcMain.handle('window:close', () => {
  const win = BrowserWindow.getFocusedWindow() ?? mainWindow
  win?.close()
})
ipcMain.handle('window:is-maximized', () => {
  const win = BrowserWindow.getFocusedWindow() ?? mainWindow
  return win?.isMaximized() ?? false
})

ipcMain.handle('app:get-config', async () => {
  return cachedConfig
})

ipcMain.handle('app:set-config', async (_e, partial: Partial<AppConfig>) => {
  const previousHotkey = cachedConfig.hotkey
  const previousAutoLaunch = cachedConfig.autoLaunch
  const previousBackground = cachedConfig.backgroundMode
  cachedConfig = { ...cachedConfig, ...partial }
  await saveConfig(cachedConfig)
  if (cachedConfig.autoLaunch !== previousAutoLaunch || cachedConfig.backgroundMode !== previousBackground) {
    applyAutoLaunch(cachedConfig.autoLaunch && cachedConfig.backgroundMode)
  }
  if (cachedConfig.hotkey !== previousHotkey) {
    registerHotkey(cachedConfig.hotkey)
  }
  if (cachedConfig.backgroundMode) {
    ensureTray()
  } else {
    destroyTray()
  }
  return cachedConfig
})

ipcMain.handle('app:quit', () => {
  isQuitting = true
  app.quit()
})

const SESSION_FILE = path.join(app.getPath('userData'), 'session.json')

ipcMain.handle('session:load', async () => {
  try {
    const raw = await fs.readFile(SESSION_FILE, 'utf-8')
    return JSON.parse(raw)
  } catch {
    return null
  }
})

ipcMain.handle('session:save', async (_e, payload: unknown) => {
  try {
    await fs.writeFile(SESSION_FILE, JSON.stringify(payload, null, 2), 'utf-8')
    return true
  } catch (err) {
    console.error('Falha ao salvar sessão', err)
    return false
  }
})

ipcMain.handle('file:open-dialog', async () => {
  if (!mainWindow) return null
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Abrir arquivo',
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'Markdown', extensions: ['md', 'markdown'] },
      { name: 'Texto', extensions: ['txt'] },
      { name: 'Todos os arquivos', extensions: ['*'] }
    ]
  })
  if (result.canceled || !result.filePaths.length) return null
  const files = await Promise.all(
    result.filePaths.map(async (filePath) => ({
      path: filePath,
      content: await fs.readFile(filePath, 'utf-8')
    }))
  )
  return files
})

ipcMain.handle('file:read', async (_e, filePath: string) => {
  const content = await fs.readFile(filePath, 'utf-8')
  return { path: filePath, content }
})

ipcMain.handle('file:save', async (_e, payload: { path: string; content: string }) => {
  await fs.writeFile(payload.path, payload.content, 'utf-8')
  return { path: payload.path }
})

ipcMain.handle('file:save-as-dialog', async (_e, payload: { content: string; defaultName?: string }) => {
  if (!mainWindow) return null
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Salvar como',
    defaultPath: payload.defaultName ?? 'sem-titulo.md',
    filters: [
      { name: 'Markdown', extensions: ['md'] },
      { name: 'Texto', extensions: ['txt'] }
    ]
  })
  if (result.canceled || !result.filePath) return null
  await fs.writeFile(result.filePath, payload.content, 'utf-8')
  return { path: result.filePath }
})

ipcMain.handle('file:rename', async (_e, payload: { oldPath: string; newName: string }) => {
  const dir = path.dirname(payload.oldPath)
  const ext = path.extname(payload.oldPath)
  const safeName = payload.newName.replace(/[\\/:*?"<>|]/g, '_').trim()
  if (!safeName) throw new Error('Nome inválido')
  const finalName = path.extname(safeName) ? safeName : `${safeName}${ext}`
  const newPath = path.join(dir, finalName)
  if (newPath === payload.oldPath) return { path: newPath }
  if (existsSync(newPath)) throw new Error('Já existe um arquivo com esse nome.')
  await fs.rename(payload.oldPath, newPath)
  return { path: newPath }
})

ipcMain.handle('file:confirm-close-unsaved', async (_e, fileName: string) => {
  if (!mainWindow) return 'cancel'
  const { response } = await dialog.showMessageBox(mainWindow, {
    type: 'warning',
    buttons: ['Salvar', 'Não salvar', 'Cancelar'],
    defaultId: 0,
    cancelId: 2,
    title: 'PRD Editor',
    message: `Deseja salvar as alterações em "${fileName}"?`,
    detail: 'Se você não salvar, suas alterações serão perdidas.'
  })
  return (['save', 'discard', 'cancel'] as const)[response] ?? 'cancel'
})

function stripMarkdown(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, (s) => s.replace(/```\w*\n?|```/g, ''))
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^\s*[*+\-]\s+/gm, '• ')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/_(.+?)_/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^-{3,}|^={3,}|^\*{3,}/gm, '')
}

function fullHtmlTemplate(title: string, body: string): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<title>${escapeHtml(title)}</title>
<style>
body { font-family: "Segoe UI", system-ui, -apple-system, sans-serif; max-width: 780px; margin: 32px auto; padding: 0 20px; line-height: 1.65; color: #1b1b1b; }
h1, h2, h3, h4, h5, h6 { color: #111; margin-top: 1.4em; }
h1 { border-bottom: 1px solid #ddd; padding-bottom: 0.3em; }
code { background: #f4f4f4; padding: 1px 5px; border-radius: 3px; font-family: Consolas, "Cascadia Code", monospace; font-size: 0.92em; }
pre { background: #f6f6f6; border: 1px solid #e1e1e1; border-radius: 6px; padding: 14px 16px; overflow-x: auto; }
pre code { background: transparent; padding: 0; }
blockquote { border-left: 3px solid #ccc; margin: 0; padding-left: 14px; color: #555; }
table { border-collapse: collapse; }
th, td { border: 1px solid #ddd; padding: 6px 10px; }
hr { border: 0; border-top: 1px solid #ddd; }
a { color: #0067c0; }
img { max-width: 100%; }
</style>
</head>
<body>
${body}
</body>
</html>`
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

ipcMain.handle(
  'export:dialog',
  async (_e, payload: { content: string; defaultName: string }) => {
    if (!mainWindow) return null
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Exportar como',
      defaultPath: payload.defaultName,
      filters: [
        { name: 'Markdown', extensions: ['md'] },
        { name: 'HTML', extensions: ['html', 'htm'] },
        { name: 'Texto puro', extensions: ['txt'] },
        { name: 'PDF', extensions: ['pdf'] }
      ]
    })
    if (result.canceled || !result.filePath) return null
    const outPath = result.filePath
    const ext = path.extname(outPath).toLowerCase()
    const title = path.basename(outPath, ext)

    if (ext === '.md' || ext === '.markdown') {
      await fs.writeFile(outPath, payload.content, 'utf-8')
    } else if (ext === '.html' || ext === '.htm') {
      const body = await marked.parse(payload.content, { gfm: true, breaks: true })
      await fs.writeFile(outPath, fullHtmlTemplate(title, body), 'utf-8')
    } else if (ext === '.txt') {
      await fs.writeFile(outPath, stripMarkdown(payload.content), 'utf-8')
    } else if (ext === '.pdf') {
      const body = await marked.parse(payload.content, { gfm: true, breaks: true })
      const html = fullHtmlTemplate(title, body)
      const tmpWin = new BrowserWindow({ show: false, webPreferences: { sandbox: true } })
      try {
        await tmpWin.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
        const pdf = await tmpWin.webContents.printToPDF({
          printBackground: true,
          margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 },
          pageSize: 'A4'
        })
        await fs.writeFile(outPath, pdf)
      } finally {
        tmpWin.destroy()
      }
    } else {
      await fs.writeFile(outPath, payload.content, 'utf-8')
    }
    return { path: outPath, format: ext.replace('.', '') }
  }
)
