<script setup lang="ts">
// TODO: use normal layout for index/random pages
const { copyright, avatarUrl } = defineProps<{ avatarUrl: string
  copyright: string }>()
</script>

<template>
  <div
    :style="{ backgroundImage: `url(${avatarUrl})` }"
    class="relative w-screen h-screen font-serif sm:text-xl md:text-2xl z-50 flex items-center justify-center"
    bg="~ center no-repeat cover"
  >
    <span mix-blend-difference color-white text-shadow-md>
      {{ copyright }}
    </span>
  </div>
</template>
