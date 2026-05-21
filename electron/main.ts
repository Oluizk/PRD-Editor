import { app, BrowserWindow, ipcMain, dialog, Menu, shell, Tray, nativeImage, globalShortcut, protocol, net, safeStorage } from 'electron'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'
import fs from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { spawn, execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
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
      if (mainWindow) {
        mainWindow.webContents.send('app:new-tab')
      }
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

  protocol.registerSchemesAsPrivileged([
    {
      scheme: 'prd-image',
      privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, bypassCSP: true }
    }
  ])

  app.whenReady().then(async () => {
    cachedConfig = await loadConfig()
    openOnReady.push(...captureFileArgs(process.argv))

    try {
      protocol.handle('prd-image', async (request) => {
        try {
          const url = new URL(request.url)
          // url.pathname is `/<encoded absolute path>` (e.g. `/C:/Users/.../img.png`)
          let raw = decodeURI(url.pathname)
          if (raw.startsWith('/')) raw = raw.slice(1)
          const absPath = path.normalize(raw)
          return net.fetch(pathToFileURL(absPath).toString())
        } catch (err) {
          console.error('prd-image protocol error', err)
          return new Response('Not Found', { status: 404 })
        }
      })
    } catch (err) {
      console.error('Falha ao registrar protocolo prd-image', err)
    }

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

// ===== Open With external editors =====
interface ExternalEditor {
  id: string
  name: string
  paths: string[]
}

const EXTERNAL_EDITORS: ExternalEditor[] = [
  {
    id: 'vscode',
    name: 'Visual Studio Code',
    paths: [
      path.join(process.env.LOCALAPPDATA ?? '', 'Programs', 'Microsoft VS Code', 'Code.exe'),
      'C:\\Program Files\\Microsoft VS Code\\Code.exe',
      'C:\\Program Files (x86)\\Microsoft VS Code\\Code.exe'
    ]
  },
  {
    id: 'cursor',
    name: 'Cursor',
    paths: [
      path.join(process.env.LOCALAPPDATA ?? '', 'Programs', 'cursor', 'Cursor.exe'),
      path.join(process.env.LOCALAPPDATA ?? '', 'Programs', 'Cursor', 'Cursor.exe')
    ]
  },
  {
    id: 'notepad',
    name: 'Notepad',
    paths: ['C:\\Windows\\System32\\notepad.exe', 'C:\\Windows\\notepad.exe']
  },
  {
    id: 'notepadpp',
    name: 'Notepad++',
    paths: [
      'C:\\Program Files\\Notepad++\\notepad++.exe',
      'C:\\Program Files (x86)\\Notepad++\\notepad++.exe'
    ]
  },
  {
    id: 'claude',
    name: 'Claude CLI',
    paths: [
      path.join(process.env.LOCALAPPDATA ?? '', 'Programs', 'Claude', 'Claude.exe'),
      path.join(process.env.APPDATA ?? '', 'npm', 'claude.cmd'),
      path.join(process.env.APPDATA ?? '', 'npm', 'claude.exe')
    ]
  }
]

function findEditor(id: string): string | null {
  const def = EXTERNAL_EDITORS.find((e) => e.id === id)
  if (!def) return null
  for (const candidate of def.paths) {
    if (candidate && existsSync(candidate)) return candidate
  }
  return null
}

ipcMain.handle('app:detect-editors', async () => {
  return EXTERNAL_EDITORS.map((def) => ({
    id: def.id,
    name: def.name,
    available: !!findEditor(def.id)
  }))
})

ipcMain.handle(
  'file:open-with',
  async (_e, payload: { editor: string; path: string }): Promise<{ ok: boolean; error?: string }> => {
    if (!payload?.path) return { ok: false, error: 'Caminho inválido' }
    const exe = findEditor(payload.editor)
    if (!exe) return { ok: false, error: 'Editor não encontrado' }
    try {
      const child = spawn(exe, [payload.path], { detached: true, stdio: 'ignore' })
      child.on('error', (err) => console.error('Falha ao abrir editor', err))
      child.unref()
      return { ok: true }
    } catch (err) {
      return { ok: false, error: (err as Error).message }
    }
  }
)

// ===== Image import =====
function imagesDir(): string {
  return path.join(app.getPath('userData'), 'images')
}

async function ensureImagesDir(): Promise<string> {
  const dir = imagesDir()
  await fs.mkdir(dir, { recursive: true })
  return dir
}

function imageUrlFor(absPath: string): string {
  const normalized = absPath.replace(/\\/g, '/')
  return 'prd-image://local/' + encodeURI(normalized)
}

ipcMain.handle('image:import', async (_e, sourcePath: string): Promise<{ url: string; relative: string | null } | null> => {
  try {
    if (!sourcePath || !existsSync(sourcePath)) return null
    const dir = await ensureImagesDir()
    const ext = path.extname(sourcePath) || '.png'
    const name = `img-${Date.now()}-${randomUUID().slice(0, 8)}${ext}`
    const dest = path.join(dir, name)
    await fs.copyFile(sourcePath, dest)
    return { url: imageUrlFor(dest), relative: null }
  } catch (err) {
    console.error('image:import falhou', err)
    return null
  }
})

ipcMain.handle('image:pick', async (): Promise<{ url: string; relative: string | null } | null> => {
  if (!mainWindow) return null
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Inserir imagem',
    properties: ['openFile'],
    filters: [{ name: 'Imagens', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp'] }]
  })
  if (result.canceled || !result.filePaths.length) return null
  return await new Promise((resolve) => {
    ipcMain.emit('image:import', { sender: { send: () => {} } }, result.filePaths[0])
    // fallback: just call directly
    ;(async () => {
      try {
        const dir = await ensureImagesDir()
        const src = result.filePaths[0]
        const ext = path.extname(src) || '.png'
        const name = `img-${Date.now()}-${randomUUID().slice(0, 8)}${ext}`
        const dest = path.join(dir, name)
        await fs.copyFile(src, dest)
        resolve({ url: imageUrlFor(dest), relative: null })
      } catch (err) {
        console.error('image:pick falhou', err)
        resolve(null)
      }
    })()
  })
})

ipcMain.handle(
  'image:import-data',
  async (_e, payload: { data: ArrayBuffer; ext: string }): Promise<{ url: string; relative: string | null } | null> => {
    try {
      const dir = await ensureImagesDir()
      const ext = payload.ext || '.png'
      const safeExt = ext.startsWith('.') ? ext : '.' + ext
      const name = `img-${Date.now()}-${randomUUID().slice(0, 8)}${safeExt}`
      const dest = path.join(dir, name)
      await fs.writeFile(dest, Buffer.from(payload.data))
      return { url: imageUrlFor(dest), relative: null }
    } catch (err) {
      console.error('image:import-data falhou', err)
      return null
    }
  }
)

// ===== AI config =====
interface AiSettings {
  endpoint: string
  apiKey: string
  model: string
}

const AI_FILE = path.join(app.getPath('userData'), 'ai-config.json')

async function loadAiSettings(): Promise<AiSettings> {
  try {
    const raw = await fs.readFile(AI_FILE, 'utf-8')
    const parsed = JSON.parse(raw) as { endpoint?: string; apiKey?: string; model?: string }
    let apiKey = ''
    if (parsed.apiKey) {
      try {
        if (safeStorage.isEncryptionAvailable() && parsed.apiKey.startsWith('enc:')) {
          apiKey = safeStorage.decryptString(Buffer.from(parsed.apiKey.slice(4), 'base64'))
        } else if (!parsed.apiKey.startsWith('enc:')) {
          apiKey = parsed.apiKey
        }
      } catch {
        apiKey = ''
      }
    }
    return {
      endpoint: parsed.endpoint ?? 'https://api.openai.com/v1/chat/completions',
      apiKey,
      model: parsed.model ?? 'gpt-4o-mini'
    }
  } catch {
    return {
      endpoint: 'https://api.openai.com/v1/chat/completions',
      apiKey: '',
      model: 'gpt-4o-mini'
    }
  }
}

async function saveAiSettings(s: AiSettings): Promise<void> {
  const out: { endpoint: string; apiKey: string; model: string } = {
    endpoint: s.endpoint,
    apiKey: '',
    model: s.model
  }
  if (s.apiKey) {
    if (safeStorage.isEncryptionAvailable()) {
      out.apiKey = 'enc:' + safeStorage.encryptString(s.apiKey).toString('base64')
    } else {
      out.apiKey = s.apiKey
    }
  }
  await fs.writeFile(AI_FILE, JSON.stringify(out, null, 2), 'utf-8')
}

ipcMain.handle('ai:get-settings', async () => {
  return await loadAiSettings()
})

ipcMain.handle('ai:save-settings', async (_e, settings: AiSettings) => {
  await saveAiSettings(settings)
  return true
})

ipcMain.handle(
  'ai:complete',
  async (_e, payload: { prompt: string; system?: string }): Promise<{ ok: boolean; text?: string; error?: string }> => {
    const settings = await loadAiSettings()
    if (!settings.apiKey) return { ok: false, error: 'Configure a chave de API em Preferências.' }
    try {
      const body = JSON.stringify({
        model: settings.model,
        messages: [
          { role: 'system', content: payload.system ?? 'Você é um assistente de escrita técnica em markdown.' },
          { role: 'user', content: payload.prompt }
        ],
        temperature: 0.4
      })
      const res = await fetch(settings.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${settings.apiKey}`
        },
        body
      })
      if (!res.ok) {
        const text = await res.text()
        return { ok: false, error: `HTTP ${res.status}: ${text.slice(0, 200)}` }
      }
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>
      }
      const text = data.choices?.[0]?.message?.content ?? ''
      return { ok: true, text }
    } catch (err) {
      return { ok: false, error: (err as Error).message }
    }
  }
)

// ===== Git status =====
function runGit(cwd: string, args: string[], timeoutMs = 1500): Promise<string> {
  return new Promise((resolve) => {
    execFile('git', args, { cwd, timeout: timeoutMs, windowsHide: true }, (err, stdout) => {
      if (err) return resolve('')
      resolve(stdout.toString())
    })
  })
}

interface DirEntry {
  name: string
  path: string
  isDir: boolean
  isHidden: boolean
}

ipcMain.handle(
  'fs:read-dir',
  async (_e, dirPath: string): Promise<{ ok: boolean; entries?: DirEntry[]; error?: string }> => {
    try {
      if (!dirPath) return { ok: false, error: 'Caminho vazio' }
      const stat = await fs.stat(dirPath).catch(() => null)
      if (!stat || !stat.isDirectory()) return { ok: false, error: 'Diretório inexistente' }
      const items = await fs.readdir(dirPath, { withFileTypes: true })
      const entries: DirEntry[] = items.map((d) => ({
        name: d.name,
        path: path.join(dirPath, d.name),
        isDir: d.isDirectory(),
        isHidden: d.name.startsWith('.')
      }))
      entries.sort((a, b) => {
        if (a.isDir !== b.isDir) return a.isDir ? -1 : 1
        return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
      })
      return { ok: true, entries }
    } catch (err) {
      return { ok: false, error: (err as Error).message }
    }
  }
)

ipcMain.handle('fs:dirname', async (_e, p: string): Promise<string> => {
  return path.dirname(p)
})

interface UpdateInfo {
  currentVersion: string
  latestVersion: string | null
  hasUpdate: boolean
  url: string | null
  name: string | null
  error?: string
}

let cachedUpdateInfo: { info: UpdateInfo; at: number } | null = null
const UPDATE_TTL_MS = 30 * 60 * 1000

function compareVersions(a: string, b: string): number {
  const norm = (v: string) => v.replace(/^v/i, '').split(/[.+-]/).slice(0, 3).map((s) => Number.parseInt(s, 10) || 0)
  const aa = norm(a)
  const bb = norm(b)
  for (let i = 0; i < 3; i++) {
    const da = aa[i] ?? 0
    const db = bb[i] ?? 0
    if (da !== db) return da - db
  }
  return 0
}

ipcMain.handle('app:check-update', async (_e, force?: boolean): Promise<UpdateInfo> => {
  const now = Date.now()
  if (!force && cachedUpdateInfo && now - cachedUpdateInfo.at < UPDATE_TTL_MS) {
    return cachedUpdateInfo.info
  }
  const currentVersion = app.getVersion()
  try {
    const res = await fetch('https://api.github.com/repos/Oluizk/PRD-Editor/releases/latest', {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'PRD-Editor' }
    })
    if (!res.ok) {
      const info: UpdateInfo = {
        currentVersion,
        latestVersion: null,
        hasUpdate: false,
        url: null,
        name: null,
        error: `HTTP ${res.status}`
      }
      cachedUpdateInfo = { info, at: now }
      return info
    }
    const data = (await res.json()) as { tag_name?: string; html_url?: string; name?: string }
    const latestVersion = data.tag_name ?? null
    const info: UpdateInfo = {
      currentVersion,
      latestVersion,
      hasUpdate: latestVersion ? compareVersions(latestVersion, currentVersion) > 0 : false,
      url: data.html_url ?? null,
      name: data.name ?? latestVersion ?? null
    }
    cachedUpdateInfo = { info, at: now }
    return info
  } catch (err) {
    const info: UpdateInfo = {
      currentVersion,
      latestVersion: null,
      hasUpdate: false,
      url: null,
      name: null,
      error: (err as Error).message
    }
    cachedUpdateInfo = { info, at: now }
    return info
  }
})

ipcMain.handle('app:open-external', async (_e, url: string): Promise<boolean> => {
  try {
    await shell.openExternal(url)
    return true
  } catch (err) {
    console.error('openExternal falhou', err)
    return false
  }
})

ipcMain.handle('fs:exists', async (_e, p: string): Promise<boolean> => {
  return existsSync(p)
})

ipcMain.handle(
  'git:status',
  async (_e, filePath: string): Promise<{ branch: string | null; dirty: boolean; tracked: boolean } | null> => {
    try {
      if (!filePath) return null
      const dir = path.dirname(filePath)
      if (!existsSync(dir)) return null
      const branch = (await runGit(dir, ['rev-parse', '--abbrev-ref', 'HEAD'])).trim()
      if (!branch) return null
      const lsOut = (await runGit(dir, ['ls-files', '--error-unmatch', filePath])).trim()
      const tracked = !!lsOut
      let dirty = false
      if (tracked) {
        const statusOut = await runGit(dir, ['status', '--porcelain', '--', filePath])
        dirty = statusOut.trim().length > 0
      }
      return { branch, dirty, tracked }
    } catch {
      return null
    }
  }
)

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
