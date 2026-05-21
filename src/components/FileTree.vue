<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ArrowUp, RefreshCw, FolderSearch, X } from '@lucide/vue'
import { useTabsStore } from '@/stores/tabs'
import { useSettingsStore } from '@/stores/settings'
import { useFileActions } from '@/composables/useFileActions'
import FileTreeNode from './FileTreeNode.vue'

interface TreeEntry {
  name: string
  path: string
  isDir: boolean
  isHidden: boolean
  expanded?: boolean
  children?: TreeEntry[]
  loading?: boolean
  error?: string
}

const tabs = useTabsStore()
const settings = useSettingsStore()
const { openPath, openDialog } = useFileActions()

const root = ref<string | null>(null)
const rootEntries = ref<TreeEntry[]>([])
const errorMsg = ref<string | null>(null)
const showHidden = ref(false)

const activeFilePath = computed(() => tabs.activeTab?.filePath ?? null)

async function deriveRoot(): Promise<string | null> {
  const path = activeFilePath.value
  if (!path || !window.prd?.fs) return null
  try {
    return await window.prd.fs.dirname(path)
  } catch {
    return null
  }
}

async function loadRoot(dir: string | null) {
  if (!dir || !window.prd?.fs) {
    root.value = null
    rootEntries.value = []
    return
  }
  root.value = dir
  errorMsg.value = null
  const res = await window.prd.fs.readDir(dir)
  if (!res.ok || !res.entries) {
    errorMsg.value = res.error ?? 'Falha ao ler diretório'
    rootEntries.value = []
    return
  }
  rootEntries.value = res.entries.map((e) => ({ ...e, expanded: false }))
}

async function loadEntry(entry: TreeEntry) {
  if (!entry.isDir || !window.prd?.fs) return
  entry.loading = true
  entry.error = undefined
  const res = await window.prd.fs.readDir(entry.path)
  entry.loading = false
  if (!res.ok || !res.entries) {
    entry.error = res.error ?? 'Falha ao ler diretório'
    entry.children = []
    return
  }
  entry.children = res.entries.map((e) => ({ ...e, expanded: false }))
}

async function toggleEntry(entry: TreeEntry) {
  if (!entry.isDir) {
    await openPath(entry.path)
    return
  }
  entry.expanded = !entry.expanded
  if (entry.expanded && !entry.children) {
    await loadEntry(entry)
  }
}

async function goUp() {
  if (!root.value || !window.prd?.fs) return
  const parent = await window.prd.fs.dirname(root.value)
  if (!parent || parent === root.value) return
  await loadRoot(parent)
}

async function reload() {
  if (!root.value) return
  await loadRoot(root.value)
}

async function pickFiles() {
  await openDialog()
}

const visibleRoot = computed<TreeEntry[]>(() => {
  if (showHidden.value) return rootEntries.value
  return rootEntries.value.filter(
    (e) => !e.isHidden && e.name !== 'node_modules' && e.name !== 'dist' && e.name !== 'dist-electron'
  )
})

function pathLabel(p: string): string {
  const parts = p.split(/[\\/]/).filter(Boolean)
  if (parts.length <= 2) return p
  return '…' + (p.includes('\\') ? '\\' : '/') + parts.slice(-2).join(p.includes('\\') ? '\\' : '/')
}

watch(
  activeFilePath,
  async (path, prev) => {
    if (!path) return
    if (root.value && prev) {
      const newDir = await window.prd?.fs?.dirname(path)
      if (newDir && newDir !== root.value && !path.startsWith(root.value)) {
        await loadRoot(newDir)
      }
      return
    }
    const d = await deriveRoot()
    if (d) await loadRoot(d)
  },
  { immediate: true }
)

function close() {
  settings.sidebarOpen = false
}
</script>

<template>
  <aside v-if="settings.sidebarOpen" class="file-tree">
    <div class="file-tree__header">
      <button class="file-tree__icon-btn" type="button" tabindex="-1" title="Subir um nível" :disabled="!root" @click="goUp">
        <ArrowUp :size="13" :stroke-width="1.75" />
      </button>
      <button class="file-tree__icon-btn" type="button" tabindex="-1" title="Atualizar" :disabled="!root" @click="reload">
        <RefreshCw :size="13" :stroke-width="1.75" />
      </button>
      <button class="file-tree__icon-btn" type="button" tabindex="-1" title="Abrir arquivo" @click="pickFiles">
        <FolderSearch :size="13" :stroke-width="1.75" />
      </button>
      <span class="file-tree__path" :title="root ?? ''">{{ root ? pathLabel(root) : 'Nenhuma pasta' }}</span>
      <button class="file-tree__icon-btn" type="button" tabindex="-1" title="Fechar painel (Ctrl+B)" @click="close">
        <X :size="13" :stroke-width="1.75" />
      </button>
    </div>
    <div class="file-tree__body">
      <div v-if="errorMsg" class="file-tree__error">{{ errorMsg }}</div>
      <div v-else-if="!root" class="file-tree__empty">
        Abra um arquivo para enxergar a pasta dele aqui.
      </div>
      <ul v-else class="file-tree__list file-tree__list--root">
        <FileTreeNode
          v-for="entry in visibleRoot"
          :key="entry.path"
          :entry="entry"
          :depth="0"
          :active-path="activeFilePath"
          :show-hidden="showHidden"
          @toggle="toggleEntry"
        />
      </ul>
    </div>
    <div class="file-tree__footer">
      <label class="file-tree__check">
        <input type="checkbox" v-model="showHidden" tabindex="-1" />
        <span>Mostrar ocultos</span>
      </label>
    </div>
  </aside>
</template>
