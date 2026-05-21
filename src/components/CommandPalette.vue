<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import Fuse from 'fuse.js'
import { useTabsStore } from '@/stores/tabs'
import { useFileActions } from '@/composables/useFileActions'
import { iconForFile } from '@/utils/fileIcons'

interface PaletteItem {
  id: string
  label: string
  detail: string
  source: 'tab' | 'file'
  path: string | null
  tabId?: string
}

const emit = defineEmits<{ (e: 'close'): void }>()

const tabs = useTabsStore()
const { openPath } = useFileActions()

const inputRef = ref<HTMLInputElement | null>(null)
const query = ref('')
const allItems = ref<PaletteItem[]>([])
const selectedIndex = ref(0)
const scanning = ref(false)

const MAX_FILES = 1500
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'dist-electron', 'release', '.next', 'build', '.cache', '.parcel-cache', 'coverage'])

function tabItems(): PaletteItem[] {
  return tabs.tabs.map((t) => ({
    id: 'tab:' + t.id,
    label: t.title,
    detail: t.filePath ?? '(sem arquivo)',
    source: 'tab' as const,
    path: t.filePath,
    tabId: t.id
  }))
}

async function scanFiles() {
  if (!window.prd?.fs) return
  const active = tabs.activeTab
  if (!active?.filePath) {
    scanning.value = false
    return
  }
  scanning.value = true
  const rootDirMaybe = await window.prd.fs.dirname(active.filePath).catch(() => null)
  if (!rootDirMaybe) {
    scanning.value = false
    return
  }
  const rootDir: string = rootDirMaybe
  const found: PaletteItem[] = []
  const seen = new Set<string>()
  tabs.tabs.forEach((t) => {
    if (t.filePath) seen.add(t.filePath.toLowerCase())
  })

  async function walk(dir: string, depth: number) {
    if (depth > 6 || found.length >= MAX_FILES) return
    if (!window.prd?.fs) return
    const res = await window.prd.fs.readDir(dir)
    if (!res.ok || !res.entries) return
    for (const entry of res.entries) {
      if (found.length >= MAX_FILES) return
      if (entry.isDir) {
        if (SKIP_DIRS.has(entry.name) || entry.isHidden) continue
        await walk(entry.path, depth + 1)
      } else {
        if (entry.isHidden) continue
        const key = entry.path.toLowerCase()
        if (seen.has(key)) continue
        seen.add(key)
        const rel = entry.path.startsWith(rootDir)
          ? entry.path.slice(rootDir.length).replace(/^[\\/]/, '')
          : entry.path
        found.push({
          id: 'file:' + entry.path,
          label: entry.name,
          detail: rel.replace(entry.name, '').replace(/[\\/]$/, '') || '.',
          source: 'file',
          path: entry.path
        })
      }
    }
  }

  try {
    await walk(rootDir, 0)
  } catch (err) {
    console.error('Palette scan falhou', err)
  }
  scanning.value = false
  allItems.value = [...tabItems(), ...found]
}

const fuse = computed(() => {
  return new Fuse(allItems.value, {
    keys: [
      { name: 'label', weight: 0.7 },
      { name: 'detail', weight: 0.3 }
    ],
    threshold: 0.4,
    ignoreLocation: true,
    includeMatches: false
  })
})

const filtered = computed<PaletteItem[]>(() => {
  const q = query.value.trim()
  if (!q) return allItems.value.slice(0, 80)
  const results = fuse.value.search(q, { limit: 80 }).map((r) => r.item)
  return results
})

watch(filtered, () => {
  selectedIndex.value = 0
})

function moveSelection(delta: number) {
  const max = filtered.value.length
  if (!max) return
  selectedIndex.value = (selectedIndex.value + delta + max) % max
  nextTick(() => {
    const el = document.querySelector('.cmd-palette__item.is-selected') as HTMLElement | null
    el?.scrollIntoView({ block: 'nearest' })
  })
}

async function commit(item?: PaletteItem) {
  const target = item ?? filtered.value[selectedIndex.value]
  if (!target) return
  if (target.source === 'tab' && target.tabId) {
    tabs.setActive(target.tabId)
  } else if (target.path) {
    await openPath(target.path)
  }
  emit('close')
}

function onKey(event: KeyboardEvent) {
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    moveSelection(1)
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    moveSelection(-1)
  } else if (event.key === 'Enter') {
    event.preventDefault()
    commit()
  } else if (event.key === 'Escape') {
    event.preventDefault()
    emit('close')
  }
}

function onBackdrop(event: MouseEvent) {
  if (event.target === event.currentTarget) emit('close')
}

function fileIcon(item: PaletteItem) {
  return iconForFile(item.label)
}

onMounted(async () => {
  allItems.value = tabItems()
  await nextTick()
  inputRef.value?.focus()
  scanFiles()
})

onUnmounted(() => {
  /* nothing */
})
</script>

<template>
  <div class="cmd-palette-backdrop" @mousedown="onBackdrop">
    <div class="cmd-palette" role="dialog" aria-label="Quick open">
      <input
        ref="inputRef"
        v-model="query"
        type="text"
        spellcheck="false"
        class="cmd-palette__input"
        placeholder="Digite para buscar arquivos abertos e da pasta atual…"
        @keydown="onKey"
      />
      <div v-if="!filtered.length" class="cmd-palette__empty">
        {{ scanning ? 'Procurando arquivos…' : 'Nada encontrado.' }}
      </div>
      <ul v-else class="cmd-palette__list">
        <li
          v-for="(item, idx) in filtered"
          :key="item.id"
          class="cmd-palette__item"
          :class="{ 'is-selected': idx === selectedIndex }"
          @mouseenter="selectedIndex = idx"
          @click="commit(item)"
        >
          <span v-if="item.source === 'tab'" class="cmd-palette__tag">aba</span>
          <span
            v-else
            class="cmd-palette__file-icon"
            :style="{ color: fileIcon(item).color, borderColor: fileIcon(item).color }"
          >{{ fileIcon(item).glyph }}</span>
          <span class="cmd-palette__label">{{ item.label }}</span>
          <span class="cmd-palette__detail">{{ item.detail }}</span>
        </li>
      </ul>
      <div class="cmd-palette__footer">
        <span>↑↓ navegar · Enter abrir · Esc fechar</span>
        <span v-if="scanning" class="cmd-palette__hint">indexando…</span>
      </div>
    </div>
  </div>
</template>
