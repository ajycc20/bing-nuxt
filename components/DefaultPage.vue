<script setup lang="ts">
defineProps<{
  avatarUrl: string
  copyright: string
}>()
</script>

<template>
  <div class="relative w-screen h-screen font-serif sm:text-xl md:text-2xl">
    <!-- 背景图片 -->
    <div class="absolute inset-0 z-50">
      <img
        v-if="avatarUrl"
        :src="avatarUrl"
        alt="background"
        class="w-full h-full object-cover"
      >
    </div>

    <!-- 版权信息 -->
    <div class="absolute inset-0 z-[52] flex items-center justify-center">
      <span class="px-6 py-3 mix-blend-difference text-white text-shadow-md">
        {{ copyright }}
      </span>
    </div>
  </div>
</template>

<style scoped>
.text-shadow-md {
  text-shadow: 0 2px 4px rgba(0,0,0,0.3);
}
</style>
