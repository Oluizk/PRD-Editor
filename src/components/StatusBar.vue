<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Pencil, Code, FileCode2, GitBranch } from '@lucide/vue'
import { useTabsStore } from '@/stores/tabs'
import { useSettingsStore } from '@/stores/settings'
import { useI18n } from '@/i18n'

const tabs = useTabsStore()
const settings = useSettingsStore()
const { t } = useI18n()

const active = computed(() => tabs.activeTab)

const gitInfo = ref<{ branch: string | null; dirty: boolean; tracked: boolean } | null>(null)

watch(
  () => active.value?.filePath,
  async (filePath) => {
    if (!filePath || !window.prd?.git) {
      gitInfo.value = null
      return
    }
    try {
      gitInfo.value = await window.prd.git.status(filePath)
    } catch {
      gitInfo.value = null
    }
  },
  { immediate: true }
)

watch(
  () => active.value?.savedContent,
  async () => {
    const path = active.value?.filePath
    if (!path || !window.prd?.git) return
    try {
      gitInfo.value = await window.prd.git.status(path)
    } catch {
      gitInfo.value = null
    }
  }
)

const stats = computed(() => {
  const content = active.value?.content ?? ''
  const lines = content.length === 0 ? 1 : content.split(/\n/).length
  const chars = content.length
  const words = content.trim().length === 0 ? 0 : content.trim().split(/\s+/).length
  return { lines, chars, words }
})

function setMode(mode: 'rich' | 'markdown' | 'code') {
  if (!active.value) return
  tabs.setMode(active.value.id, mode)
}
</script>

<template>
  <footer class="statusbar no-drag">
    <span v-if="gitInfo?.branch" class="statusbar__item statusbar__git" :title="t('status.branch')">
      <GitBranch :size="12" :stroke-width="1.75" />
      <span>{{ gitInfo.branch }}</span>
      <span v-if="gitInfo.dirty" class="statusbar__git-dot" aria-hidden="true"></span>
    </span>
    <span class="statusbar__item">{{ t('status.lines') }} {{ stats.lines }}</span>
    <span class="statusbar__item">{{ t('status.words') }} {{ stats.words }}</span>
    <span class="statusbar__item">{{ t('status.chars') }} {{ stats.chars }}</span>
    <span class="statusbar__spacer"></span>
    <span class="statusbar__zoom">
      <button class="statusbar__btn" type="button" tabindex="-1" @click="settings.decreaseFont" aria-label="Diminuir fonte">−</button>
      <button class="statusbar__btn" type="button" tabindex="-1" @click="settings.resetFont" :title="`Fonte: ${settings.fontSize}px`">{{ settings.fontSize }}</button>
      <button class="statusbar__btn" type="button" tabindex="-1" @click="settings.increaseFont" aria-label="Aumentar fonte">+</button>
    </span>
    <div class="statusbar__seg" role="tablist" aria-label="Modo de edição">
      <button
        type="button"
        class="statusbar__mode"
        tabindex="-1"
        :class="{ 'is-active': active?.mode === 'rich' }"
        :aria-pressed="active?.mode === 'rich'"
        @click="setMode('rich')"
        title="Modo Visual (Ctrl+E / Alt+V)"
      >
        <Pencil :size="12" :stroke-width="1.75" />
        <span>{{ t('editor.mode.rich') }}</span>
      </button>
      <button
        type="button"
        class="statusbar__mode"
        tabindex="-1"
        :class="{ 'is-active': active?.mode === 'markdown' }"
        :aria-pressed="active?.mode === 'markdown'"
        @click="setMode('markdown')"
        title="Modo Markdown (Ctrl+M / Alt+M)"
      >
        <Code :size="12" :stroke-width="1.75" />
        <span>{{ t('editor.mode.markdown') }}</span>
      </button>
      <button
        type="button"
        class="statusbar__mode"
        tabindex="-1"
        :class="{ 'is-active': active?.mode === 'code' }"
        :aria-pressed="active?.mode === 'code'"
        @click="setMode('code')"
        title="Modo Code (Ctrl+K / Alt+C)"
      >
        <FileCode2 :size="12" :stroke-width="1.75" />
        <span>{{ t('editor.mode.code') }}</span>
      </button>
    </div>
  </footer>
</template>
