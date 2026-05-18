import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { useSettingsStore } from './settings'
import type { EditorMode } from '@/types/editor'
import { useI18n } from '@/i18n'

export type { EditorMode }

export interface Tab {
  id: string
  title: string
  filePath: string | null
  content: string
  savedContent: string
  mode: EditorMode
  userTitle: string | null
  pinned: boolean
}

interface PersistedTab {
  id: string
  filePath: string | null
  content: string
  savedContent: string
  mode: EditorMode
  userTitle: string | null
  pinned: boolean
}

interface PersistedSession {
  tabs: PersistedTab[]
  activeId: string | null
}

const SESSION_KEY = 'prdeditor:session'

let counter = 0
const nextId = () => `tab-${Date.now()}-${++counter}`

const DEFAULT_TITLE = 'Sem título'

function fileNameWithoutExt(name: string): string {
  return name.replace(/\.(md|markdown|txt|html?|pdf)$/i, '')
}

function fileNameFromPath(filePath: string): string {
  const segments = filePath.split(/[\\/]/)
  return segments[segments.length - 1] || filePath
}

export function deriveTitleFromContent(content: string): string {
  const firstLine = content.split(/\r?\n/).find((line) => line.trim().length > 0) ?? ''
  const cleaned = firstLine
    .replace(/^#{1,6}\s+/, '')
    .replace(/^[*+\-]\s+\[[x ]\]\s+/i, '')
    .replace(/^[*+\-]\s+/, '')
    .replace(/^>\s+/, '')
    .replace(/^\d+\.\s+/, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/_(.+?)_/g, '$1')
    .replace(/`(.+?)`/g, '$1')
    .trim()
  if (!cleaned) return DEFAULT_TITLE
  return cleaned.length > 80 ? cleaned.slice(0, 77) + '...' : cleaned
}

function createBlankTab(mode: EditorMode = 'rich', initialContent = ''): Tab {
  return {
    id: nextId(),
    title: DEFAULT_TITLE,
    filePath: null,
    content: initialContent,
    savedContent: initialContent,
    mode,
    userTitle: null,
    pinned: false
  }
}

function computedTitle(tab: Tab, firstLineAsTitle: boolean): string {
  if (tab.filePath) return fileNameFromPath(tab.filePath)
  if (tab.userTitle && tab.userTitle.trim()) return tab.userTitle.trim()
  if (firstLineAsTitle) return deriveTitleFromContent(tab.content)
  return DEFAULT_TITLE
}

function tryLoadSession(): PersistedSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as PersistedSession
    if (!parsed || !Array.isArray(parsed.tabs)) return null
    return parsed
  } catch {
    return null
  }
}

export const useTabsStore = defineStore('tabs', () => {
  const restored = tryLoadSession()
  const initialTabs: Tab[] = restored && restored.tabs.length
    ? restored.tabs.map((t) => ({
        id: t.id || nextId(),
        title: DEFAULT_TITLE,
        filePath: t.filePath ?? null,
        content: t.content ?? '',
        savedContent: t.savedContent ?? t.content ?? '',
        mode: t.mode ?? 'rich',
        userTitle: t.userTitle ?? null,
        pinned: !!t.pinned
      }))
    : [createBlankTab()]
  const tabs = ref<Tab[]>(initialTabs)
  const activeId = ref<string>(
    restored?.activeId && tabs.value.some((t) => t.id === restored.activeId)
      ? restored.activeId
      : tabs.value[0].id
  )
  const defaultMode = ref<EditorMode>('rich')

  const activeTab = computed(() => tabs.value.find((t) => t.id === activeId.value) ?? null)
  const isDirty = (tab: Tab) => tab.content !== tab.savedContent

  function refreshTitle(tab: Tab) {
    const settings = useSettingsStore()
    tab.title = computedTitle(tab, settings.firstLineAsTitle)
  }

  function setActive(id: string) {
    if (tabs.value.some((t) => t.id === id)) activeId.value = id
  }

  function newTab() {
    const settings = useSettingsStore()
    const { t } = useI18n()
    const initial = settings.firstLineAsTitle ? `# ${t('app.defaultHeading')}\n` : ''
    const tab = createBlankTab(defaultMode.value, initial)
    tabs.value.push(tab)
    activeId.value = tab.id
    refreshTitle(tab)
    return tab
  }

  function togglePin(id: string) {
    const tab = tabs.value.find((t) => t.id === id)
    if (!tab) return
    tab.pinned = !tab.pinned
    const index = tabs.value.findIndex((t) => t.id === id)
    if (tab.pinned) {
      const firstUnpinnedIdx = tabs.value.findIndex((t) => !t.pinned)
      const target = firstUnpinnedIdx < 0 ? tabs.value.length - 1 : firstUnpinnedIdx
      if (index > target) {
        const [item] = tabs.value.splice(index, 1)
        tabs.value.splice(target, 0, item)
      }
    } else {
      const lastPinnedIdx = [...tabs.value].reverse().findIndex((t) => t.pinned)
      const target = lastPinnedIdx < 0 ? 0 : tabs.value.length - 1 - lastPinnedIdx + 1
      if (index < target) {
        const [item] = tabs.value.splice(index, 1)
        tabs.value.splice(target - 1, 0, item)
      }
    }
  }

  function closeOthers(id: string) {
    tabs.value = tabs.value.filter((t) => t.id === id || t.pinned)
    if (!tabs.value.some((t) => t.id === activeId.value)) {
      activeId.value = tabs.value[0]?.id ?? ''
    }
    if (tabs.value.length === 0) {
      const blank = createBlankTab(defaultMode.value)
      tabs.value.push(blank)
      activeId.value = blank.id
    }
  }

  function closeAll() {
    tabs.value = tabs.value.filter((t) => t.pinned)
    if (tabs.value.length === 0) {
      const blank = createBlankTab(defaultMode.value)
      tabs.value.push(blank)
      activeId.value = blank.id
    } else {
      activeId.value = tabs.value[0].id
    }
  }

  function openFile(filePath: string, content: string) {
    const existing = tabs.value.find((t) => t.filePath === filePath)
    if (existing) {
      activeId.value = existing.id
      return existing
    }
    const current = activeTab.value
    let target: Tab
    if (
      current &&
      !current.filePath &&
      !current.userTitle &&
      current.content === '' &&
      current.savedContent === ''
    ) {
      current.filePath = filePath
      current.content = content
      current.savedContent = content
      target = current
    } else {
      target = {
        id: nextId(),
        title: fileNameFromPath(filePath),
        filePath,
        content,
        savedContent: content,
        mode: defaultMode.value,
        userTitle: null,
        pinned: false
      }
      tabs.value.push(target)
      activeId.value = target.id
    }
    refreshTitle(target)
    return target
  }

  function updateContent(id: string, content: string) {
    const tab = tabs.value.find((t) => t.id === id)
    if (!tab) return
    tab.content = content
    refreshTitle(tab)
  }

  function markSaved(id: string, filePath: string, content: string) {
    const tab = tabs.value.find((t) => t.id === id)
    if (!tab) return
    tab.filePath = filePath
    tab.content = content
    tab.savedContent = content
    tab.userTitle = null
    refreshTitle(tab)
  }

  function setMode(id: string, mode: EditorMode) {
    const tab = tabs.value.find((t) => t.id === id)
    if (tab) tab.mode = mode
  }

  function toggleMode(id: string) {
    const tab = tabs.value.find((t) => t.id === id)
    if (!tab) return
    tab.mode = tab.mode === 'rich' ? 'markdown' : 'rich'
  }

  function renameTab(id: string, newName: string) {
    const tab = tabs.value.find((t) => t.id === id)
    if (!tab) return
    const trimmed = newName.trim()
    if (!trimmed) {
      tab.userTitle = null
    } else {
      tab.userTitle = fileNameWithoutExt(trimmed)
    }
    refreshTitle(tab)
  }

  function setFilePath(id: string, newPath: string) {
    const tab = tabs.value.find((t) => t.id === id)
    if (!tab) return
    tab.filePath = newPath
    tab.userTitle = null
    refreshTitle(tab)
  }

  function removeTab(id: string) {
    const index = tabs.value.findIndex((t) => t.id === id)
    if (index < 0) return
    tabs.value.splice(index, 1)
    if (tabs.value.length === 0) {
      const blank = createBlankTab(defaultMode.value)
      tabs.value.push(blank)
      activeId.value = blank.id
      refreshTitle(blank)
      return
    }
    if (activeId.value === id) {
      const fallback = tabs.value[Math.min(index, tabs.value.length - 1)]
      activeId.value = fallback.id
    }
  }

  function moveTab(fromIndex: number, toIndex: number) {
    if (fromIndex < 0 || toIndex < 0 || fromIndex >= tabs.value.length || toIndex >= tabs.value.length) return
    const movingTab = tabs.value[fromIndex]
    const destinationTab = tabs.value[toIndex]
    if (movingTab.pinned !== destinationTab.pinned) return
    const [item] = tabs.value.splice(fromIndex, 1)
    tabs.value.splice(toIndex, 0, item)
  }

  function refreshAllTitles() {
    tabs.value.forEach(refreshTitle)
  }

  watch(
    [tabs, activeId],
    () => {
      try {
        const payload: PersistedSession = {
          activeId: activeId.value || null,
          tabs: tabs.value.map((t) => ({
            id: t.id,
            filePath: t.filePath,
            content: t.content,
            savedContent: t.savedContent,
            mode: t.mode,
            userTitle: t.userTitle,
            pinned: t.pinned
          }))
        }
        localStorage.setItem(SESSION_KEY, JSON.stringify(payload))
      } catch {
        /* ignore */
      }
    },
    { deep: true }
  )

  tabs.value.forEach(refreshTitle)

  return {
    tabs,
    activeId,
    activeTab,
    defaultMode,
    isDirty,
    setActive,
    newTab,
    openFile,
    updateContent,
    markSaved,
    setMode,
    toggleMode,
    renameTab,
    setFilePath,
    removeTab,
    moveTab,
    refreshAllTitles,
    togglePin,
    closeOthers,
    closeAll
  }
})
