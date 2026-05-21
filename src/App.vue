<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import TitleBar from './components/TitleBar.vue'
import EditorHost from './components/EditorHost.vue'
import StatusBar from './components/StatusBar.vue'
import CommandPalette from './components/CommandPalette.vue'
import { useTabsStore, type Tab } from './stores/tabs'
import { useSettingsStore } from './stores/settings'
import { useFileActions } from './composables/useFileActions'

const tabs = useTabsStore()
const settings = useSettingsStore()
const { openDialog, openPath, save, saveAs, exportAs, closeTab } = useFileActions()

const titleBarRef = ref<InstanceType<typeof TitleBar> | null>(null)
const editorHostRef = ref<InstanceType<typeof EditorHost> | null>(null)
const paletteOpen = ref(false)

async function maybeFormatBeforeSave() {
  const active = tabs.activeTab
  if (!active || active.mode !== 'code' || !settings.formatOnSave) return
  try {
    await editorHostRef.value?.format?.()
  } catch (err) {
    console.error('Format on save falhou', err)
  }
}

watch(
  () => settings.defaultMode,
  (mode) => {
    tabs.defaultMode = mode
  },
  { immediate: true }
)

let offOpen: (() => void) | null = null
let offNewTab: (() => void) | null = null

async function onKey(event: KeyboardEvent) {
  if (event.key === 'F2') {
    event.preventDefault()
    const active = tabs.activeTab
    if (active && titleBarRef.value) {
      ;(titleBarRef.value as unknown as { startRename: (t: Tab) => void }).startRename(active)
    }
    return
  }

  const key = event.key.toLowerCase()

  if (event.altKey && !event.ctrlKey && !event.shiftKey && !event.metaKey) {
    if (key === 'c') {
      event.preventDefault()
      if (tabs.activeTab) tabs.setMode(tabs.activeTab.id, 'code')
      return
    }
    if (key === 'v') {
      event.preventDefault()
      if (tabs.activeTab) tabs.setMode(tabs.activeTab.id, 'rich')
      return
    }
    if (key === 'm') {
      event.preventDefault()
      if (tabs.activeTab) tabs.setMode(tabs.activeTab.id, 'markdown')
      return
    }
  }

  const ctrl = event.ctrlKey || event.metaKey
  if (!ctrl) return

  if (key === 'b' && !event.shiftKey && !event.altKey) {
    event.preventDefault()
    event.stopPropagation()
    settings.sidebarOpen = !settings.sidebarOpen
    return
  }
  if (key === 'p' && !event.shiftKey && !event.altKey) {
    event.preventDefault()
    event.stopPropagation()
    paletteOpen.value = !paletteOpen.value
    return
  }

  if (key === 't' || key === 'n') {
    event.preventDefault()
    tabs.newTab()
  } else if (key === 'w') {
    event.preventDefault()
    if (tabs.activeTab) await closeTab(tabs.activeTab)
  } else if (key === 'o') {
    event.preventDefault()
    await openDialog()
  } else if (key === 's' && event.shiftKey) {
    event.preventDefault()
    if (tabs.activeTab) {
      await maybeFormatBeforeSave()
      await saveAs(tabs.activeTab)
    }
  } else if (key === 's') {
    event.preventDefault()
    if (tabs.activeTab) {
      await maybeFormatBeforeSave()
      await save(tabs.activeTab)
    }
  } else if (key === 'e' && event.shiftKey) {
    event.preventDefault()
    if (tabs.activeTab) await exportAs(tabs.activeTab)
  } else if (key === 'e') {
    event.preventDefault()
    if (tabs.activeTab) tabs.setMode(tabs.activeTab.id, 'rich')
  } else if (key === 'm') {
    event.preventDefault()
    if (tabs.activeTab) tabs.setMode(tabs.activeTab.id, 'markdown')
  } else if (key === 'k') {
    event.preventDefault()
    if (tabs.activeTab) tabs.setMode(tabs.activeTab.id, 'code')
  } else if (key === 'tab') {
    event.preventDefault()
    const idx = tabs.tabs.findIndex((t) => t.id === tabs.activeId)
    const dir = event.shiftKey ? -1 : 1
    const next = tabs.tabs[(idx + dir + tabs.tabs.length) % tabs.tabs.length]
    if (next) tabs.setActive(next.id)
  } else if (key === '=' || key === '+') {
    event.preventDefault()
    settings.increaseFont()
  } else if (key === '-') {
    event.preventDefault()
    settings.decreaseFont()
  } else if (key === '0') {
    event.preventDefault()
    settings.resetFont()
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKey, true)
  offOpen = window.prd.file.onOpenPaths((paths) => {
    paths.forEach(openPath)
  })
  offNewTab = window.prd.file.onNewTabRequest(() => {
    tabs.newTab()
  })
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKey, true)
  offOpen?.()
  offNewTab?.()
})
</script>

<template>
  <div class="app-shell">
    <TitleBar ref="titleBarRef" />
    <EditorHost ref="editorHostRef" />
    <StatusBar />
    <CommandPalette v-if="paletteOpen" @close="paletteOpen = false" />
  </div>
</template>
