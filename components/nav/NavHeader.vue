<script setup lang="ts">
import { ref } from 'vue'
import type { NavigationItem } from '~/config/navigation'

defineProps<{
  items: NavigationItem[]
}>()

const mouseInHeader = ref(false)

function handleMouseEnter() {
  mouseInHeader.value = true
}

function handleMouseLeave() {
  mouseInHeader.value = false
}
</script>

<template>
  <header
    class="fixed top-0 left-0 right-0 h-16 z-[60]"
    @mouseenter="handleMouseEnter"
    @mouseleave="handleMouseLeave"
  >
    <nav
      class="max-w-7xl mx-auto px-4 h-full flex items-center justify-end transition-opacity duration-300"
      :class="{
        'opacity-100': mouseInHeader,
        'opacity-0': !mouseInHeader,
      }"
    >
      <div class="flex items-center space-x-4">
        <NuxtLink
          v-for="item in items"
          :key="item.to"
          :to="item.to"
          :prefetch="true"
          class="px-4 py-2 rounded-lg transition-colors text-white mix-blend-difference"
          active-class="text-primary-500"
        >
          <div class="flex items-center space-x-2">
            <Icon :name="item.icon" />
            <span>{{ item.name }}</span>
          </div>
        </NuxtLink>
      </div>
    </nav>
  </header>
</template>
