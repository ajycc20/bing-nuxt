<script setup lang="ts">
const { copyright, avatarUrl } = defineProps<{ avatarUrl: string
  copyright: string }>()
</script>

<template>
  <div
    :style="{ backgroundImage: `url(${avatarUrl})` }"
    class="relative w-screen h-screen font-serif sm:text-xl md:text-2xl z-50 flex items-center justify-center"
  >
    {{ copyright }}
  </div>
</template>
