<script setup lang="ts">
import { ref } from 'vue'
import { blockItems, type BlockItem } from './slashItems'

const props = defineProps<{ pick: (item: BlockItem) => void }>()
const query = ref('')

function filter(item: BlockItem) {
  const q = query.value.trim().toLowerCase()
  if (!q) return true
  if (item.title.toLowerCase().includes(q)) return true
  if (item.description.toLowerCase().includes(q)) return true
  return item.keywords.some((k) => k.toLowerCase().includes(q))
}
</script>

<template>
  <div class="block-picker">
    <input
      v-model="query"
      class="block-picker__search"
      type="text"
      placeholder="Transformar em..."
      autofocus
    />
    <div class="block-picker__list">
      <button
        v-for="item in blockItems.filter(filter)"
        :key="item.id"
        class="block-menu__item"
        type="button"
        @mousedown.prevent="props.pick(item)"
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
  </div>
</template>
