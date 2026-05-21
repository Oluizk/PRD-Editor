import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import type { EditorMode } from '@/types/editor'

const STORAGE_KEY = 'prdeditor:settings'

export type ThemePreference = 'system' | 'light' | 'dark'

interface PersistedSettings {
  defaultMode: EditorMode
  wordWrap: boolean
  fontSize: number
  showLineNumbers: boolean
  theme: ThemePreference
  firstLineAsTitle: boolean
  sidebarOpen: boolean
  formatOnSave: boolean
}

const defaults: PersistedSettings = {
  defaultMode: 'rich',
  wordWrap: true,
  fontSize: 14,
  showLineNumbers: false,
  theme: 'system',
  firstLineAsTitle: true,
  sidebarOpen: false,
  formatOnSave: false
}

function load(): PersistedSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...defaults }
    return { ...defaults, ...(JSON.parse(raw) as Partial<PersistedSettings>) }
  } catch {
    return { ...defaults }
  }
}

export const useSettingsStore = defineStore('settings', () => {
  const initial = load()
  const defaultMode = ref<EditorMode>(initial.defaultMode)
  const wordWrap = ref<boolean>(initial.wordWrap)
  const fontSize = ref<number>(initial.fontSize)
  const showLineNumbers = ref<boolean>(initial.showLineNumbers)
  const theme = ref<ThemePreference>(initial.theme)
  const firstLineAsTitle = ref<boolean>(initial.firstLineAsTitle)
  const sidebarOpen = ref<boolean>(initial.sidebarOpen)
  const formatOnSave = ref<boolean>(initial.formatOnSave)
  const systemDark = ref(false)

  if (typeof window !== 'undefined') {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    systemDark.value = mq.matches
    mq.addEventListener('change', (e) => {
      systemDark.value = e.matches
    })
  }

  const effectiveTheme = computed<'light' | 'dark'>(() => {
    if (theme.value === 'light') return 'light'
    if (theme.value === 'dark') return 'dark'
    return systemDark.value ? 'dark' : 'light'
  })

  watch(
    effectiveTheme,
    (value) => {
      if (typeof document !== 'undefined') {
        document.documentElement.dataset.theme = value
      }
    },
    { immediate: true }
  )

  watch(
    [defaultMode, wordWrap, fontSize, showLineNumbers, theme, firstLineAsTitle, sidebarOpen, formatOnSave],
    () => {
      const data: PersistedSettings = {
        defaultMode: defaultMode.value,
        wordWrap: wordWrap.value,
        fontSize: fontSize.value,
        showLineNumbers: showLineNumbers.value,
        theme: theme.value,
        firstLineAsTitle: firstLineAsTitle.value,
        sidebarOpen: sidebarOpen.value,
        formatOnSave: formatOnSave.value
      }
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
      } catch {
        // ignore quota errors
      }
    },
    { deep: true }
  )

  function increaseFont() {
    fontSize.value = Math.min(28, fontSize.value + 1)
  }
  function decreaseFont() {
    fontSize.value = Math.max(10, fontSize.value - 1)
  }
  function resetFont() {
    fontSize.value = defaults.fontSize
  }
  function setTheme(value: ThemePreference) {
    theme.value = value
  }

  return {
    defaultMode,
    wordWrap,
    fontSize,
    showLineNumbers,
    theme,
    firstLineAsTitle,
    sidebarOpen,
    formatOnSave,
    effectiveTheme,
    increaseFont,
    decreaseFont,
    resetFont,
    setTheme
  }
})
