<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

export interface NavigationOption {
  to: RouteLocationRaw
  name: string
  hide?: boolean
  display?: boolean
  icon?: string
  disabled?: boolean
}

const { options, preventScrollTop = false } = defineProps<{
  options: NavigationOption[]
  preventScrollTop?: boolean
}>()
</script>

<template>
  <div>
    <template v-for="(option, index) in options.filter(item => !item.hide)" :key="option?.name || index">
      <NuxtLink v-if="!option.disabled" :to="option.to" relative flex cursor-pointer transition-all hover:bg-active transition-100 @click="!preventScrollTop && $scrollToTop">
        <span>{{ option.name }}</span>
      </NuxtLink>
    </template>
  </div>
</template>
