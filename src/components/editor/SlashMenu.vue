<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { BlockItem } from './slashItems'

const props = defineProps<{
  items: BlockItem[]
  command: (item: BlockItem) => void
}>()

const selectedIndex = ref(0)

function onKey(event: KeyboardEvent) {
  if (event.key === 'ArrowDown') {
    selectedIndex.value = (selectedIndex.value + 1) % Math.max(1, props.items.length)
    event.preventDefault()
    return true
  }
  if (event.key === 'ArrowUp') {
    selectedIndex.value =
      (selectedIndex.value - 1 + Math.max(1, props.items.length)) % Math.max(1, props.items.length)
    event.preventDefault()
    return true
  }
  if (event.key === 'Enter') {
    selectItem(selectedIndex.value)
    event.preventDefault()
    return true
  }
  return false
}

function selectItem(index: number) {
  const item = props.items[index]
  if (item) props.command(item)
}

defineExpose({ onKey })

const visibleItems = computed(() => props.items.slice(0, 12))

onMounted(() => {
  selectedIndex.value = 0
})
</script>

<template>
  <div class="block-menu" role="listbox">
    <div v-if="visibleItems.length === 0" class="block-menu__empty">Nenhum bloco encontrado</div>
    <button
      v-for="(item, index) in visibleItems"
      :key="item.id"
      class="block-menu__item"
      :class="{ 'is-active': index === selectedIndex }"
      type="button"
      @mousedown.prevent="selectItem(index)"
      @mouseenter="selectedIndex = index"
    >
      <span class="block-menu__icon">
        <component :is="item.icon" :size="16" :stroke-width="1.75" />
      </span>
      <span class="block-menu__text">
        <span class="block-menu__title">{{ item.title }}</span>
        <span class="block-menu__desc">{{ item.description }}</span>
      </span>
    </button>
  </div>
</template>
