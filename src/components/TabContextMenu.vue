<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { Pin, PinOff, Pencil, X, Layers, ExternalLink } from '@lucide/vue'
import { useTabsStore, type Tab } from '@/stores/tabs'
import { useI18n } from '@/i18n'
import { useFileActions } from '@/composables/useFileActions'

const props = defineProps<{ tab: Tab | null; x: number; y: number }>()
const emit = defineEmits<{ (e: 'close'): void; (e: 'rename', tab: Tab): void }>()

const tabs = useTabsStore()
const { t } = useI18n()
const { closeTab } = useFileActions()

interface EditorOption {
  id: string
  name: string
  available: boolean
}

const editors = ref<EditorOption[]>([])
const showOpenWith = ref(false)

async function loadEditors() {
  try {
    if (!window.prd?.file?.detectExternalEditors) return
    editors.value = await window.prd.file.detectExternalEditors()
  } catch (err) {
    console.error('Falha ao detectar editores', err)
  }
}

async function openWith(editorId: string) {
  if (!props.tab?.filePath || !window.prd?.file?.openWith) return
  await window.prd.file.openWith({ editor: editorId, path: props.tab.filePath })
  emit('close')
}

const style = computed(() => {
  if (!props.tab) return { display: 'none' }
  const maxX = window.innerWidth - 240
  const maxY = window.innerHeight - 280
  return {
    top: Math.min(props.y, Math.max(8, maxY)) + 'px',
    left: Math.min(props.x, Math.max(8, maxX)) + 'px'
  }
})

const hasFile = computed(() => !!props.tab?.filePath)

function action(fn: () => void) {
  fn()
  emit('close')
}

function onDocMouseDown(event: MouseEvent) {
  const target = event.target as HTMLElement | null
  if (target && target.closest('.tab-ctx')) return
  emit('close')
}

function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') emit('close')
}

onMounted(() => {
  document.addEventListener('mousedown', onDocMouseDown)
  window.addEventListener('keydown', onKey)
  loadEditors()
})
onUnmounted(() => {
  document.removeEventListener('mousedown', onDocMouseDown)
  window.removeEventListener('keydown', onKey)
})
</script>

<template>
  <Teleport to="body">
    <div v-if="tab" class="tab-ctx" :style="style" role="menu">
      <button class="tab-ctx__item" type="button" @click="action(() => tabs.togglePin(tab!.id))">
        <component :is="tab.pinned ? PinOff : Pin" :size="14" :stroke-width="1.75" />
        <span>{{ tab.pinned ? t('tab.unpin') : t('tab.pin') }}</span>
      </button>
      <button class="tab-ctx__item" type="button" @click="action(() => emit('rename', tab!))">
        <Pencil :size="14" :stroke-width="1.75" />
        <span>{{ t('tab.rename') }}</span>
      </button>
      <div v-if="hasFile" class="tab-ctx__sep" />
      <div
        v-if="hasFile"
        class="tab-ctx__sub"
        @mouseenter="showOpenWith = true"
        @mouseleave="showOpenWith = false"
      >
        <button class="tab-ctx__item" type="button">
          <ExternalLink :size="14" :stroke-width="1.75" />
          <span>{{ t('tab.openWith') }}</span>
          <span class="tab-ctx__chev">›</span>
        </button>
        <div v-if="showOpenWith" class="tab-ctx__submenu">
          <button
            v-for="ed in editors"
            :key="ed.id"
            class="tab-ctx__item"
            type="button"
            :disabled="!ed.available"
            @click="openWith(ed.id)"
          >
            <span>{{ ed.name }}</span>
            <span v-if="!ed.available" class="tab-ctx__chev">—</span>
          </button>
        </div>
      </div>
      <div class="tab-ctx__sep" />
      <button class="tab-ctx__item" type="button" @click="action(() => closeTab(tab!))">
        <X :size="14" :stroke-width="1.75" />
        <span>{{ t('tab.close') }}</span>
      </button>
      <button class="tab-ctx__item" type="button" @click="action(() => tabs.closeOthers(tab!.id))">
        <Layers :size="14" :stroke-width="1.75" />
        <span>{{ t('tab.closeOthers') }}</span>
      </button>
      <button class="tab-ctx__item" type="button" @click="action(() => tabs.closeAll())">
        <X :size="14" :stroke-width="1.75" />
        <span>{{ t('tab.closeAll') }}</span>
      </button>
    </div>
  </Teleport>
</template>
