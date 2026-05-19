<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Sparkles, X } from '@lucide/vue'
import { useTabsStore } from '@/stores/tabs'
import { useI18n } from '@/i18n'

const emit = defineEmits<{ (e: 'close'): void }>()
const tabs = useTabsStore()
const { t } = useI18n()

const settings = ref({ endpoint: '', apiKey: '', model: '' })
const prompt = ref('')
const output = ref('')
const loading = ref(false)
const error = ref('')
const editingSettings = ref(false)

onMounted(async () => {
  try {
    settings.value = await window.prd.ai.getSettings()
    if (!settings.value.apiKey) editingSettings.value = true
  } catch (err) {
    console.error(err)
  }
})

async function saveSettings() {
  try {
    await window.prd.ai.saveSettings({ ...settings.value })
    editingSettings.value = false
  } catch (err) {
    error.value = (err as Error).message
  }
}

async function run() {
  error.value = ''
  output.value = ''
  loading.value = true
  try {
    const context = tabs.activeTab?.content ?? ''
    const fullPrompt = context
      ? `${prompt.value}\n\nDocumento atual:\n---\n${context}\n---`
      : prompt.value
    const res = await window.prd.ai.complete({ prompt: fullPrompt })
    if (res.ok) output.value = res.text ?? ''
    else error.value = res.error ?? 'Erro desconhecido'
  } catch (err) {
    error.value = (err as Error).message
  } finally {
    loading.value = false
  }
}

function insert() {
  if (!output.value || !tabs.activeTab) return
  const tab = tabs.activeTab
  const newContent = (tab.content.replace(/\s*$/, '') + '\n\n' + output.value).replace(/^\n+/, '')
  tabs.updateContent(tab.id, newContent)
  emit('close')
}
</script>

<template>
  <Teleport to="body">
    <div class="ai-panel-backdrop" @click.self="emit('close')">
      <div class="ai-panel" role="dialog" aria-modal="true">
        <header class="ai-panel__header">
          <Sparkles :size="16" :stroke-width="1.75" />
          <span>{{ t('ai.title') }}</span>
          <button class="ai-panel__close" type="button" @click="emit('close')" :aria-label="t('ai.close')">
            <X :size="14" :stroke-width="1.75" />
          </button>
        </header>

        <section v-if="editingSettings" class="ai-panel__settings">
          <label>
            <span>{{ t('ai.endpoint') }}</span>
            <input v-model="settings.endpoint" spellcheck="false" />
          </label>
          <label>
            <span>{{ t('ai.model') }}</span>
            <input v-model="settings.model" spellcheck="false" />
          </label>
          <label>
            <span>{{ t('ai.apiKey') }}</span>
            <input v-model="settings.apiKey" type="password" spellcheck="false" />
          </label>
          <button class="ai-panel__primary" type="button" @click="saveSettings">{{ t('ai.save') }}</button>
        </section>

        <section v-else class="ai-panel__main">
          <label class="ai-panel__prompt">
            <span>{{ t('ai.prompt') }}</span>
            <textarea v-model="prompt" rows="4" spellcheck="false"></textarea>
          </label>
          <div class="ai-panel__actions">
            <button class="ai-panel__primary" type="button" :disabled="loading || !prompt.trim()" @click="run">
              {{ loading ? t('ai.thinking') : t('ai.run') }}
            </button>
            <button class="ai-panel__link" type="button" @click="editingSettings = true">
              {{ t('menu.aiSettings') }}
            </button>
          </div>
          <p v-if="error" class="ai-panel__error">{{ error }}</p>
          <div v-if="output" class="ai-panel__output">
            <pre>{{ output }}</pre>
            <button class="ai-panel__primary" type="button" @click="insert">{{ t('ai.insert') }}</button>
          </div>
        </section>
      </div>
    </div>
  </Teleport>
</template>
