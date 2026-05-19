<script setup lang="ts">
import { computed } from 'vue'
import RichEditor from './editor/RichEditor.vue'
import MarkdownEditor from './editor/MarkdownEditor.vue'
import { useTabsStore } from '@/stores/tabs'
import { useSettingsStore } from '@/stores/settings'

const tabs = useTabsStore()
const settings = useSettingsStore()

const active = computed(() => tabs.activeTab)

function onUpdate(value: string) {
  if (active.value) tabs.updateContent(active.value.id, value)
}
</script>

<template>
  <main class="editor-host">
    <template v-if="active">
      <RichEditor
        v-if="active.mode === 'rich'"
        :key="active.id + ':rich'"
        :model-value="active.content"
        :font-size="settings.fontSize"
        :word-wrap="settings.wordWrap"
        @update:model-value="onUpdate"
      />
      <MarkdownEditor
        v-else-if="active.mode === 'code'"
        :key="active.id + ':code'"
        :model-value="active.content"
        :font-size="settings.fontSize"
        :word-wrap="settings.wordWrap"
        :show-line-numbers="true"
        :code-mode="true"
        @update:model-value="onUpdate"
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
  </main>
</template>
