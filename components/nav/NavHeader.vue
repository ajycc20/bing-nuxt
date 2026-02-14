<script setup lang="ts">
import type { NavigationItem } from '~/config/navigation'
import { ref } from 'vue'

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
    class="fixed left-0 right-0 top-0 z-[60] h-16"
    @mouseenter="handleMouseEnter"
    @mouseleave="handleMouseLeave"
  >
    <nav
      class="w-full h-full flex items-center justify-end px-4 transition-opacity duration-300"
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
          class="rounded-lg px-4 py-2 text-white mix-blend-difference transition-colors"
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
