<script setup lang="ts">
import { computed, ref } from 'vue'
import RichEditor from './editor/RichEditor.vue'
import MarkdownEditor from './editor/MarkdownEditor.vue'
import CodeEditor from './editor/CodeEditor.vue'
import CodeToolbar from './CodeToolbar.vue'
import FileTree from './FileTree.vue'
import { useTabsStore } from '@/stores/tabs'
import { useSettingsStore } from '@/stores/settings'
import { detectLanguageFromPath, type LanguageId } from '@/utils/cmLanguages'

const tabs = useTabsStore()
const settings = useSettingsStore()

const active = computed(() => tabs.activeTab)

const codeRef = ref<InstanceType<typeof CodeEditor> | null>(null)
const detectedLang = ref<LanguageId>('plain')
const overrideLang = ref<Partial<Record<string, LanguageId>>>({})

const currentLang = computed<LanguageId>(() => {
  const tab = active.value
  if (!tab) return 'plain'
  return overrideLang.value[tab.id] ?? detectLanguageFromPath(tab.filePath)
})

const formatError = ref<string | null>(null)

function onUpdate(value: string) {
  if (active.value) tabs.updateContent(active.value.id, value)
}

function onLanguageDetected(lang: LanguageId) {
  detectedLang.value = lang
}

function onLanguageChange(lang: LanguageId) {
  const tab = active.value
  if (!tab) return
  overrideLang.value = { ...overrideLang.value, [tab.id]: lang }
}

async function doFormat() {
  formatError.value = null
  await codeRef.value?.format()
}

function doFind() {
  codeRef.value?.openSearch()
}

function onFormatError(err: string) {
  formatError.value = err
  setTimeout(() => {
    if (formatError.value === err) formatError.value = null
  }, 4000)
}

defineExpose({
  format: doFormat
})
</script>

<template>
  <div class="editor-host-shell">
    <FileTree />
    <main class="editor-host">
      <CodeToolbar
        v-if="active && active.mode === 'code'"
        :language="currentLang"
        @language="onLanguageChange"
        @format="doFormat"
        @find="doFind"
      />
      <div v-if="formatError" class="editor-host__error">{{ formatError }}</div>
      <div class="editor-host__pane">
        <template v-if="active">
          <RichEditor
            v-if="active.mode === 'rich'"
            :key="active.id + ':rich'"
            :model-value="active.content"
            :font-size="settings.fontSize"
            :word-wrap="settings.wordWrap"
            @update:model-value="onUpdate"
          />
          <CodeEditor
            v-else-if="active.mode === 'code'"
            ref="codeRef"
            :key="active.id + ':code'"
            :model-value="active.content"
            :font-size="settings.fontSize"
            :word-wrap="settings.wordWrap"
            :file-path="active.filePath"
            :language="currentLang"
            :theme="settings.effectiveTheme"
            @update:model-value="onUpdate"
            @language="onLanguageDetected"
            @format-error="onFormatError"
          />
          <MarkdownEditor
            v-else
            :key="active.id + ':md'"
            :model-value="active.content"
            :font-size="settings.fontSize"
            :word-wrap="settings.wordWrap"
            :show-line-numbers="settings.showLineNumbers"
            @update:model-value="onUpdate"
          />
        </template>
      </div>
    </main>
  </div>
</template>
