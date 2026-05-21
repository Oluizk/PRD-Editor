<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { Minus, Plus, X, Square, Copy, Pin } from '@lucide/vue'
import { useTabsStore, type Tab } from '@/stores/tabs'
import { useFileActions } from '@/composables/useFileActions'
import { useI18n } from '@/i18n'
import SettingsMenu from './SettingsMenu.vue'
import TabContextMenu from './TabContextMenu.vue'

const tabs = useTabsStore()
const { closeTab, renameFile } = useFileActions()
const { t } = useI18n()
const maximized = ref(false)

const ctxMenu = ref<{ tab: Tab; x: number; y: number } | null>(null)

function onContextMenu(event: MouseEvent, tab: Tab) {
  event.preventDefault()
  event.stopPropagation()
  ctxMenu.value = { tab, x: event.clientX, y: event.clientY }
}

function closeCtxMenu() {
  ctxMenu.value = null
}

function onContextRename(tab: Tab) {
  ctxMenu.value = null
  startRename(tab)
}

const editingId = ref<string | null>(null)
const editingValue = ref('')
const editingInput = ref<HTMLInputElement | null>(null)
const tabsContainerRef = ref<HTMLDivElement | null>(null)

let off: (() => void) | null = null

function onTabsWheel(event: WheelEvent) {
  const container = tabsContainerRef.value
  if (!container) return
  if (event.deltaY === 0) return
  const max = container.scrollWidth - container.clientWidth
  if (max <= 0) return
  event.preventDefault()
  container.scrollLeft += event.deltaY
}

onMounted(async () => {
  maximized.value = await window.prd.window.isMaximized()
  off = window.prd.window.onMaximizedChange((value) => {
    maximized.value = value
  })
})

onUnmounted(() => {
  off?.()
})

async function onMinimize() {
  try {
    await window.prd.window.minimize()
  } catch (err) {
    console.error('minimize falhou', err)
  }
}
async function onToggleMaximize() {
  try {
    const isMax = await window.prd.window.toggleMaximize()
    maximized.value = !!isMax
  } catch (err) {
    console.error('toggle maximize falhou', err)
  }
}
async function onClose() {
  try {
    await window.prd.window.close()
  } catch (err) {
    console.error('close falhou', err)
  }
}

function onSelect(tab: Tab) {
  if (editingId.value === tab.id) return
  tabs.setActive(tab.id)
}

async function onCloseTab(event: MouseEvent, tab: Tab) {
  event.stopPropagation()
  await closeTab(tab)
}

function onMiddleClick(event: MouseEvent, tab: Tab) {
  if (event.button === 1) {
    event.preventDefault()
    closeTab(tab)
  }
}

const dragFromIndex = { value: -1 }
function onDragStart(event: DragEvent, index: number) {
  if (editingId.value) {
    event.preventDefault()
    return
  }
  dragFromIndex.value = index
  event.dataTransfer?.setData('text/plain', String(index))
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
}
function onDragOver(event: DragEvent) {
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
}
function onDrop(event: DragEvent, toIndex: number) {
  event.preventDefault()
  const from = dragFromIndex.value
  if (from < 0 || from === toIndex) return
  tabs.moveTab(from, toIndex)
  dragFromIndex.value = -1
}

async function startRename(tab: Tab) {
  editingId.value = tab.id
  editingValue.value = tab.title
  await nextTick()
  editingInput.value?.focus()
  editingInput.value?.select()
}

async function commitRename(tab: Tab) {
  if (editingId.value !== tab.id) return
  const value = editingValue.value
  editingId.value = null
  if (!value.trim() || value === tab.title) return
  await renameFile(tab, value)
}

function cancelRename() {
  editingId.value = null
  editingValue.value = ''
}
</script>

<template>
  <header class="titlebar" :class="{ 'is-maximized': maximized }">
    <div ref="tabsContainerRef" class="titlebar__tabs" @wheel="onTabsWheel">
      <div
        v-for="(tab, index) in tabs.tabs"
        :key="tab.id"
        class="tab"
        :class="{ 'is-active': tab.id === tabs.activeId, 'is-dirty': tabs.isDirty(tab), 'is-editing': editingId === tab.id, 'is-pinned': tab.pinned }"
        :draggable="editingId !== tab.id"
        :title="tab.filePath ?? tab.title"
        tabindex="-1"
        @click="onSelect(tab)"
        @dblclick.stop="startRename(tab)"
        @mousedown="onMiddleClick($event, tab)"
        @contextmenu="onContextMenu($event, tab)"
        @dragstart="onDragStart($event, index)"
        @dragover="onDragOver"
        @drop="onDrop($event, index)"
      >
        <template v-if="editingId === tab.id">
          <input
            ref="editingInput"
            v-model="editingValue"
            class="tab__input"
            type="text"
            spellcheck="false"
            @click.stop
            @mousedown.stop
            @blur="commitRename(tab)"
            @keydown.enter.prevent="commitRename(tab)"
            @keydown.escape.prevent="cancelRename"
          />
        </template>
        <template v-else>
          <span class="tab__title">
            <Pin v-if="tab.pinned" class="tab__pin" :size="11" :stroke-width="2" />
            <span v-if="tabs.isDirty(tab)" class="tab__dot" aria-hidden="true"></span>
            {{ tab.title }}
          </span>
          <button class="tab__close" type="button" tabindex="-1" :aria-label="t('tab.close')" @click="onCloseTab($event, tab)">
            <X :size="12" :stroke-width="1.75" />
          </button>
        </template>
      </div>
      <button class="titlebar__new" type="button" tabindex="-1" :aria-label="t('tab.new')" :title="t('tab.new') + ' (Ctrl+T)'" @click="tabs.newTab()">
        <Plus :size="14" :stroke-width="1.75" />
      </button>
    </div>

    <div class="titlebar__drag" aria-hidden="true"></div>

    <SettingsMenu @rename-active="startRename($event)" />

    <div class="titlebar__controls">
      <button class="titlebar__btn" type="button" tabindex="-1" :aria-label="t('window.minimize')" :title="t('window.minimize')" @click="onMinimize">
        <Minus :size="14" :stroke-width="1.5" />
      </button>
      <button class="titlebar__btn" type="button" tabindex="-1" :aria-label="maximized ? t('window.restore') : t('window.maximize')" :title="maximized ? t('window.restore') : t('window.maximize')" @click="onToggleMaximize">
        <Copy v-if="maximized" :size="12" :stroke-width="1.5" />
        <Square v-else :size="11" :stroke-width="1.5" />
      </button>
      <button class="titlebar__btn titlebar__btn--close" type="button" tabindex="-1" :aria-label="t('window.close')" :title="t('window.close')" @click="onClose">
        <X :size="14" :stroke-width="1.5" />
      </button>
    </div>
    <TabContextMenu
      v-if="ctxMenu"
      :tab="ctxMenu.tab"
      :x="ctxMenu.x"
      :y="ctxMenu.y"
      @close="closeCtxMenu"
      @rename="onContextRename"
    />
  </header>
</template>
