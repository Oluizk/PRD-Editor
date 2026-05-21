<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import {
  Settings,
  FilePlus2,
  FolderOpen,
  Save,
  FileDown,
  FileOutput,
  Sun,
  Moon,
  Monitor,
  WrapText,
  ListOrdered,
  Check,
  Pencil,
  Heading1,
  Languages,
  PanelBottom,
  Power,
  KeyRound,
  Sparkles,
  PanelLeft,
  Wand2,
  RefreshCw,
  ChevronRight
} from '@lucide/vue'
import AiPanel from './AiPanel.vue'
import { useSettingsStore, type ThemePreference } from '@/stores/settings'
import { useTabsStore, type Tab } from '@/stores/tabs'
import { useFileActions } from '@/composables/useFileActions'
import { useI18n, availableLocales, type Locale } from '@/i18n'

const emit = defineEmits<{ (e: 'rename-active', tab: Tab): void }>()

const settings = useSettingsStore()
const tabs = useTabsStore()
const { openDialog, save, saveAs, exportAs } = useFileActions()
const { t, locale, setLocale } = useI18n()

const open = ref(false)
const triggerEl = ref<HTMLButtonElement | null>(null)
const menuEl = ref<HTMLDivElement | null>(null)
const menuPos = ref({ top: 0, right: 0 })

const appConfig = ref<{ backgroundMode: boolean; autoLaunch: boolean; hotkey: string }>({
  backgroundMode: false,
  autoLaunch: false,
  hotkey: 'Alt+N'
})

const hotkeyDraft = ref('Alt+N')
const aiOpen = ref(false)
const expandedSection = ref<string | null>(null)

const themeLabel = computed(() => {
  if (settings.theme === 'light') return t('menu.theme.light')
  if (settings.theme === 'dark') return t('menu.theme.dark')
  return t('menu.theme.system')
})

const localeLabel = computed(() => {
  return availableLocales.find((l) => l.value === locale.value)?.label ?? locale.value
})

const updateStatus = ref<{ checking: boolean; message: string; url: string | null }>(
  { checking: false, message: '', url: null }
)

async function loadAppConfig() {
  try {
    if (window.prd?.appConfig) {
      appConfig.value = await window.prd.appConfig.get()
      hotkeyDraft.value = appConfig.value.hotkey
    }
  } catch (err) {
    console.error('Falha ao carregar config', err)
  }
}

async function updateAppConfig(partial: Partial<typeof appConfig.value>) {
  try {
    if (!window.prd?.appConfig) return
    appConfig.value = await window.prd.appConfig.set(partial)
  } catch (err) {
    console.error('Falha ao atualizar config', err)
  }
}

function updatePos() {
  if (!triggerEl.value) return
  const rect = triggerEl.value.getBoundingClientRect()
  menuPos.value = {
    top: rect.bottom + 4,
    right: Math.max(4, window.innerWidth - rect.right)
  }
}

function toggle() {
  if (!open.value) {
    updatePos()
    loadAppConfig()
  }
  open.value = !open.value
  expandedSection.value = null
}

function close() {
  open.value = false
  expandedSection.value = null
}

function toggleSection(name: string) {
  expandedSection.value = expandedSection.value === name ? null : name
}

const active = computed(() => tabs.activeTab)

async function onSave() {
  if (active.value) await save(active.value)
  close()
}
async function onSaveAs() {
  if (active.value) await saveAs(active.value)
  close()
}
async function onExport() {
  if (active.value) await exportAs(active.value)
  close()
}
async function onOpen() {
  await openDialog()
  close()
}
function onNew() {
  tabs.newTab()
  close()
}
function onRename() {
  if (active.value) emit('rename-active', active.value)
  close()
}

function setTheme(value: ThemePreference) {
  settings.setTheme(value)
}

function toggleFirstLineAsTitle() {
  settings.firstLineAsTitle = !settings.firstLineAsTitle
  tabs.refreshAllTitles()
}

function onLocale(value: Locale) {
  setLocale(value)
  tabs.refreshAllTitles()
}

function commitHotkey() {
  const value = hotkeyDraft.value.trim()
  if (!value) return
  updateAppConfig({ hotkey: value })
}

async function onCheckUpdate() {
  if (!window.prd?.update) return
  updateStatus.value = { checking: true, message: 'Verificando...', url: null }
  try {
    const info = await window.prd.update.check(true)
    if (info.hasUpdate && info.latestVersion) {
      updateStatus.value = {
        checking: false,
        message: `Nova versão ${info.latestVersion} disponível`,
        url: info.url
      }
    } else if (info.error) {
      updateStatus.value = { checking: false, message: `Erro: ${info.error}`, url: null }
    } else {
      updateStatus.value = {
        checking: false,
        message: `Atualizado (v${info.currentVersion})`,
        url: null
      }
    }
  } catch {
    updateStatus.value = { checking: false, message: 'Falha ao verificar', url: null }
  }
}

async function onOpenUpdateUrl() {
  if (updateStatus.value.url && window.prd?.update) {
    await window.prd.update.openExternal(updateStatus.value.url)
    close()
  }
}

function onDocumentMouseDown(event: MouseEvent) {
  if (!open.value) return
  const target = event.target as Node | null
  if (!target) return
  if (triggerEl.value?.contains(target)) return
  if (menuEl.value?.contains(target)) return
  close()
}

function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape' && open.value) close()
}

function onResize() {
  if (open.value) updatePos()
}

onMounted(() => {
  document.addEventListener('mousedown', onDocumentMouseDown)
  window.addEventListener('keydown', onKey)
  window.addEventListener('resize', onResize)
  loadAppConfig()
})
onUnmounted(() => {
  document.removeEventListener('mousedown', onDocumentMouseDown)
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('resize', onResize)
})
</script>

<template>
  <div class="settings">
    <button
      ref="triggerEl"
      class="settings__trigger"
      type="button"
      tabindex="-1"
      :aria-label="t('menu.preferences')"
      :aria-expanded="open"
      :class="{ 'is-active': open }"
      @click="toggle"
    >
      <Settings :size="16" :stroke-width="1.75" />
    </button>
    <Teleport to="body">
      <div
        v-if="open"
        ref="menuEl"
        class="settings__menu settings__menu--grouped"
        role="menu"
        :style="{ top: menuPos.top + 'px', right: menuPos.right + 'px' }"
      >
        <div class="settings__group">
          <div class="settings__label">{{ t('menu.section.file') }}</div>
          <button class="settings__item" type="button" role="menuitem" @click="onNew">
            <FilePlus2 :size="15" :stroke-width="1.75" />
            <span>{{ t('menu.new') }}</span>
            <span class="settings__hint">Ctrl+T</span>
          </button>
          <button class="settings__item" type="button" role="menuitem" @click="onOpen">
            <FolderOpen :size="15" :stroke-width="1.75" />
            <span>{{ t('menu.open') }}</span>
            <span class="settings__hint">Ctrl+O</span>
          </button>
          <button class="settings__item" type="button" role="menuitem" @click="onSave" :disabled="!active">
            <Save :size="15" :stroke-width="1.75" />
            <span>{{ t('menu.save') }}</span>
            <span class="settings__hint">Ctrl+S</span>
          </button>
          <button class="settings__item" type="button" role="menuitem" @click="onSaveAs" :disabled="!active">
            <FileDown :size="15" :stroke-width="1.75" />
            <span>{{ t('menu.saveAs') }}</span>
            <span class="settings__hint">Ctrl+Shift+S</span>
          </button>
          <button class="settings__item" type="button" role="menuitem" @click="onExport" :disabled="!active">
            <FileOutput :size="15" :stroke-width="1.75" />
            <span>{{ t('menu.export') }}</span>
            <span class="settings__hint">Ctrl+Shift+E</span>
          </button>
          <button class="settings__item" type="button" role="menuitem" @click="onRename" :disabled="!active">
            <Pencil :size="15" :stroke-width="1.75" />
            <span>{{ t('menu.rename') }}</span>
            <span class="settings__hint">F2</span>
          </button>
        </div>

        <div class="settings__sep" role="separator"></div>

        <div class="settings__group">
          <button class="settings__item" type="button" role="menuitem" @click="() => { aiOpen = true; close() }">
            <Sparkles :size="15" :stroke-width="1.75" />
            <span>{{ t('menu.ai') }}</span>
          </button>
        </div>

        <div class="settings__sep" role="separator"></div>

        <div class="settings__group">
          <div class="settings__label">{{ t('menu.section.appearance') }}</div>
          <button
            class="settings__item settings__item--expandable"
            type="button"
            role="menuitem"
            @click="toggleSection('theme')"
            :aria-expanded="expandedSection === 'theme'"
          >
            <Monitor :size="15" :stroke-width="1.75" />
            <span>{{ t('menu.theme') }}</span>
            <span class="settings__value">{{ themeLabel }}</span>
            <ChevronRight class="settings__chev" :class="{ 'is-open': expandedSection === 'theme' }" :size="14" />
          </button>
          <div v-show="expandedSection === 'theme'" class="settings__sub">
            <button class="settings__item settings__item--sub" type="button" role="menuitemradio" :aria-checked="settings.theme === 'system'" @click="setTheme('system')">
              <Monitor :size="14" :stroke-width="1.75" />
              <span>{{ t('menu.theme.system') }}</span>
              <Check v-if="settings.theme === 'system'" class="settings__check" :size="13" />
            </button>
            <button class="settings__item settings__item--sub" type="button" role="menuitemradio" :aria-checked="settings.theme === 'light'" @click="setTheme('light')">
              <Sun :size="14" :stroke-width="1.75" />
              <span>{{ t('menu.theme.light') }}</span>
              <Check v-if="settings.theme === 'light'" class="settings__check" :size="13" />
            </button>
            <button class="settings__item settings__item--sub" type="button" role="menuitemradio" :aria-checked="settings.theme === 'dark'" @click="setTheme('dark')">
              <Moon :size="14" :stroke-width="1.75" />
              <span>{{ t('menu.theme.dark') }}</span>
              <Check v-if="settings.theme === 'dark'" class="settings__check" :size="13" />
            </button>
          </div>

          <button
            class="settings__item settings__item--expandable"
            type="button"
            role="menuitem"
            @click="toggleSection('lang')"
            :aria-expanded="expandedSection === 'lang'"
          >
            <Languages :size="15" :stroke-width="1.75" />
            <span>{{ t('menu.language') }}</span>
            <span class="settings__value">{{ localeLabel }}</span>
            <ChevronRight class="settings__chev" :class="{ 'is-open': expandedSection === 'lang' }" :size="14" />
          </button>
          <div v-show="expandedSection === 'lang'" class="settings__sub">
            <button
              v-for="opt in availableLocales"
              :key="opt.value"
              class="settings__item settings__item--sub"
              type="button"
              role="menuitemradio"
              :aria-checked="locale === opt.value"
              @click="onLocale(opt.value)"
            >
              <Languages :size="14" :stroke-width="1.75" />
              <span>{{ opt.label }}</span>
              <Check v-if="locale === opt.value" class="settings__check" :size="13" />
            </button>
          </div>
        </div>

        <div class="settings__sep" role="separator"></div>

        <div class="settings__group">
          <div class="settings__label">{{ t('menu.section.editor') }}</div>
          <button
            class="settings__item"
            type="button"
            role="menuitemcheckbox"
            :aria-checked="settings.firstLineAsTitle"
            @click="toggleFirstLineAsTitle"
          >
            <Heading1 :size="15" :stroke-width="1.75" />
            <span>{{ t('menu.firstLineTitle') }}</span>
            <Check v-if="settings.firstLineAsTitle" class="settings__check" :size="14" />
          </button>
          <button class="settings__item" type="button" role="menuitemcheckbox" :aria-checked="settings.wordWrap" @click="settings.wordWrap = !settings.wordWrap">
            <WrapText :size="15" :stroke-width="1.75" />
            <span>{{ t('menu.wordWrap') }}</span>
            <Check v-if="settings.wordWrap" class="settings__check" :size="14" />
          </button>
          <button class="settings__item" type="button" role="menuitemcheckbox" :aria-checked="settings.showLineNumbers" @click="settings.showLineNumbers = !settings.showLineNumbers">
            <ListOrdered :size="15" :stroke-width="1.75" />
            <span>{{ t('menu.lineNumbers') }}</span>
            <Check v-if="settings.showLineNumbers" class="settings__check" :size="14" />
          </button>
          <button class="settings__item" type="button" role="menuitemcheckbox" :aria-checked="settings.formatOnSave" @click="settings.formatOnSave = !settings.formatOnSave">
            <Wand2 :size="15" :stroke-width="1.75" />
            <span>{{ t('menu.formatOnSave') }}</span>
            <Check v-if="settings.formatOnSave" class="settings__check" :size="14" />
          </button>
          <button class="settings__item" type="button" role="menuitemcheckbox" :aria-checked="settings.sidebarOpen" @click="settings.sidebarOpen = !settings.sidebarOpen">
            <PanelLeft :size="15" :stroke-width="1.75" />
            <span>{{ t('menu.sidebar') }}</span>
            <span class="settings__hint">Ctrl+B</span>
            <Check v-if="settings.sidebarOpen" class="settings__check" :size="14" />
          </button>
        </div>

        <div class="settings__sep" role="separator"></div>

        <div class="settings__group">
          <button
            class="settings__item settings__item--expandable"
            type="button"
            role="menuitem"
            @click="toggleSection('system')"
            :aria-expanded="expandedSection === 'system'"
          >
            <Power :size="15" :stroke-width="1.75" />
            <span>{{ t('menu.section.system') }}</span>
            <ChevronRight class="settings__chev" :class="{ 'is-open': expandedSection === 'system' }" :size="14" />
          </button>
          <div v-show="expandedSection === 'system'" class="settings__sub">
            <button
              class="settings__item settings__item--sub"
              type="button"
              role="menuitemcheckbox"
              :aria-checked="appConfig.backgroundMode"
              @click="updateAppConfig({ backgroundMode: !appConfig.backgroundMode })"
            >
              <PanelBottom :size="14" :stroke-width="1.75" />
              <span>{{ t('menu.backgroundMode') }}</span>
              <Check v-if="appConfig.backgroundMode" class="settings__check" :size="13" />
            </button>
            <button
              class="settings__item settings__item--sub"
              type="button"
              role="menuitemcheckbox"
              :aria-checked="appConfig.autoLaunch"
              :disabled="!appConfig.backgroundMode"
              @click="updateAppConfig({ autoLaunch: !appConfig.autoLaunch })"
            >
              <Power :size="14" :stroke-width="1.75" />
              <span>{{ t('menu.autoLaunch') }}</span>
              <Check v-if="appConfig.autoLaunch" class="settings__check" :size="13" />
            </button>
            <div class="settings__item settings__item--sub settings__item--row">
              <KeyRound :size="14" :stroke-width="1.75" />
              <span>{{ t('menu.hotkey') }}</span>
              <input
                class="settings__hotkey"
                type="text"
                v-model="hotkeyDraft"
                spellcheck="false"
                @keydown.enter.prevent="commitHotkey"
                @blur="commitHotkey"
              />
            </div>
            <button
              class="settings__item settings__item--sub"
              type="button"
              role="menuitem"
              @click="onCheckUpdate"
              :disabled="updateStatus.checking"
            >
              <RefreshCw :size="14" :stroke-width="1.75" :class="{ 'is-spinning': updateStatus.checking }" />
              <span>{{ t('menu.checkUpdate') }}</span>
            </button>
            <button
              v-if="updateStatus.url"
              class="settings__item settings__item--sub settings__item--accent"
              type="button"
              role="menuitem"
              @click="onOpenUpdateUrl"
            >
              <span class="settings__status">{{ updateStatus.message }}</span>
            </button>
            <div v-else-if="updateStatus.message" class="settings__item settings__item--sub settings__item--row">
              <span class="settings__status">{{ updateStatus.message }}</span>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
    <AiPanel v-if="aiOpen" @close="aiOpen = false" />
  </div>
</template>
