<script setup lang="ts">
defineProps<{
  avatarUrl: string
  copyright: string
}>()
</script>

<template>
  <div class="relative h-screen w-screen font-serif md:text-2xl sm:text-xl">
    <!-- 背景图片 -->
    <div class="absolute inset-0 z-50">
      <img
        v-if="avatarUrl"
        :src="avatarUrl"
        alt="background"
        class="h-full w-full object-cover"
      >
    </div>

    <!-- 版权信息 -->
    <div class="absolute inset-0 z-[52] flex items-center justify-center">
      <span class="px-6 py-3 text-white text-shadow-md mix-blend-difference">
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
