<script setup lang="ts">
import { computed } from 'vue'
import { Wand2, Search, WrapText, Hash } from '@lucide/vue'
import { useSettingsStore } from '@/stores/settings'
import { SUPPORTED_LANGUAGES, type LanguageId } from '@/utils/cmLanguages'
import { isFormattable } from '@/utils/prettierFormat'

const props = defineProps<{
  language: LanguageId
}>()

const emit = defineEmits<{
  (e: 'language', lang: LanguageId): void
  (e: 'format'): void
  (e: 'find'): void
}>()

const settings = useSettingsStore()

const canFormat = computed(() => isFormattable(props.language))
</script>

<template>
  <div class="code-toolbar">
    <button
      class="code-toolbar__btn"
      type="button"
      tabindex="-1"
      :disabled="!canFormat"
      :title="canFormat ? 'Formatar (Shift+Alt+F)' : `Sem formatador para ${language}`"
      @click="emit('format')"
    >
      <Wand2 :size="13" :stroke-width="1.75" />
      <span>Formatar</span>
    </button>
    <button
      class="code-toolbar__btn"
      type="button"
      tabindex="-1"
      title="Localizar / Substituir (Ctrl+F / Ctrl+H)"
      @click="emit('find')"
    >
      <Search :size="13" :stroke-width="1.75" />
      <span>Localizar</span>
    </button>
    <button
      class="code-toolbar__btn"
      type="button"
      tabindex="-1"
      :class="{ 'is-active': settings.wordWrap }"
      title="Quebra de linha"
      @click="settings.wordWrap = !settings.wordWrap"
    >
      <WrapText :size="13" :stroke-width="1.75" />
    </button>
    <button
      class="code-toolbar__btn"
      type="button"
      tabindex="-1"
      :class="{ 'is-active': settings.showLineNumbers }"
      title="Números de linha"
      @click="settings.showLineNumbers = !settings.showLineNumbers"
    >
      <Hash :size="13" :stroke-width="1.75" />
    </button>
    <span class="code-toolbar__spacer"></span>
    <label class="code-toolbar__lang">
      <span>Linguagem</span>
      <select
        class="code-toolbar__select"
        tabindex="-1"
        :value="language"
        @change="(e) => emit('language', (e.target as HTMLSelectElement).value as LanguageId)"
      >
        <option v-for="opt in SUPPORTED_LANGUAGES" :key="opt.id" :value="opt.id">{{ opt.label }}</option>
      </select>
    </label>
  </div>
</template>
