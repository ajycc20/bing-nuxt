<script setup lang="ts">
const props = defineProps<{
  avatarUrl: string
  copyright: string
}>()

// 英雄图是首屏 LCP 元素：在 head 中预加载，让浏览器尽早发起请求，
// 不与 JS 解析/水合争抢发现时机。图片跨域取自 cn.bing.com，需带 crossorigin。
useHead(() => ({
  link: props.avatarUrl
    ? [{ rel: 'preload', as: 'image', href: props.avatarUrl, crossorigin: '' }]
    : [],
}))
</script>

<template>
  <div class="relative h-screen w-full overflow-hidden font-serif">
    <!-- 背景图片 -->
    <div class="absolute inset-0 z-0">
      <img
        v-if="avatarUrl"
        :src="avatarUrl"
        :alt="copyright || 'Bing 每日壁纸'"
        fetchpriority="high"
        loading="eager"
        decoding="async"
        class="h-full w-full object-cover transition-transform duration-10000 ease-in-out hover:scale-105"
      >
      <!-- 渐变叠加层 -->
      <div class="absolute inset-0 bg-gradient-to-b from-black/30 via-black/10 to-black/40"></div>
    </div>

    <!-- 内容容器 -->
    <div class="relative z-10 h-full flex flex-col items-center justify-center px-4">
      <!-- 标题 -->
      <div class="text-center mb-8 animate-fade-in">
        <h1 class="text-4xl md:text-6xl lg:text-7xl font-bold text-white mb-4 text-shadow-lg">
          Bing 每日壁纸
        </h1>
        <p class="text-xl md:text-2xl text-gray-200 text-shadow-md">
          探索世界各地的美丽风景
        </p>
      </div>

      <!-- 版权信息 -->
      <div class="absolute bottom-8 left-0 right-0 text-center animate-slide-up">
        <div class="inline-block px-6 py-3 bg-black/30 backdrop-blur-sm rounded-full border border-white/20 text-white text-shadow-md transition-all duration-300 hover:bg-black/50 hover:scale-105">
          {{ copyright }}
        </div>
      </div>

      <!-- 底部操作按钮：默认"浏览画廊"，页面可通过 actions 插槽追加自定义操作 -->
      <div class="absolute bottom-24 left-0 right-0 flex justify-center gap-4 animate-slide-up-delay">
        <slot name="actions">
          <NuxtLink
            to="/gallery"
            class="px-8 py-3 bg-white/20 backdrop-blur-sm rounded-full border border-white/30 text-white font-medium transition-all duration-300 hover:bg-white/30 hover:scale-105 hover:shadow-lg"
          >
            浏览画廊
          </NuxtLink>
        </slot>
      </div>
    </div>
  </div>
</template>

<style scoped>
.text-shadow-md {
  text-shadow: 0 2px 4px rgba(0,0,0,0.3);
}

.text-shadow-lg {
  text-shadow: 0 4px 8px rgba(0,0,0,0.5), 0 2px 4px rgba(0,0,0,0.3);
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes slideUp {
  from {
    opacity: 0;
    transform: translateY(30px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.animate-fade-in {
  animation: fadeIn 1s ease-out forwards;
}

.animate-slide-up {
  animation: slideUp 1s ease-out 0.3s forwards;
  opacity: 0;
}

.animate-slide-up-delay {
  animation: slideUp 1s ease-out 0.6s forwards;
  opacity: 0;
}
</style>
