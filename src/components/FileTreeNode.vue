<script setup lang="ts">
import { computed } from 'vue'
import { ChevronRight, ChevronDown, Folder, FolderOpen } from '@lucide/vue'
import { iconForFile } from '@/utils/fileIcons'

defineOptions({ name: 'FileTreeNode' })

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

const props = defineProps<{
  entry: TreeEntry
  depth: number
  activePath: string | null
  showHidden: boolean
}>()

const emit = defineEmits<{ (e: 'toggle', entry: TreeEntry): void }>()

const indent = computed(() => 4 + props.depth * 14 + 'px')

const visibleChildren = computed<TreeEntry[]>(() => {
  const list = props.entry.children ?? []
  if (props.showHidden) return list
  return list.filter(
    (e) => !e.isHidden && e.name !== 'node_modules' && e.name !== 'dist' && e.name !== 'dist-electron'
  )
})

const fileIcon = computed(() => (props.entry.isDir ? null : iconForFile(props.entry.name)))

const isActive = computed(() => !props.entry.isDir && props.entry.path === props.activePath)
</script>

<template>
  <li class="file-tree__item">
    <button
      class="file-tree__row"
      :class="{ 'is-dir': entry.isDir, 'is-active': isActive }"
      type="button"
      tabindex="-1"
      :style="{ paddingLeft: indent }"
      :title="entry.path"
      @click="emit('toggle', entry)"
    >
      <span v-if="entry.isDir" class="file-tree__chev">
        <ChevronDown v-if="entry.expanded" :size="12" :stroke-width="2" />
        <ChevronRight v-else :size="12" :stroke-width="2" />
      </span>
      <span v-else class="file-tree__chev file-tree__chev--empty" />
      <template v-if="entry.isDir">
        <FolderOpen v-if="entry.expanded" :size="14" :stroke-width="1.75" class="file-tree__folder" />
        <Folder v-else :size="14" :stroke-width="1.75" class="file-tree__folder" />
      </template>
      <span
        v-else-if="fileIcon"
        class="file-tree__file-icon"
        :style="{ color: fileIcon.color, borderColor: fileIcon.color }"
      >{{ fileIcon.glyph }}</span>
      <span class="file-tree__name">{{ entry.name }}</span>
    </button>
    <ul v-if="entry.isDir && entry.expanded" class="file-tree__list">
      <FileTreeNode
        v-for="child in visibleChildren"
        :key="child.path"
        :entry="child"
        :depth="depth + 1"
        :active-path="activePath"
        :show-hidden="showHidden"
        @toggle="(e) => emit('toggle', e)"
      />
    </ul>
  </li>
</template>
