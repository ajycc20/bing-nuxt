<script setup lang="ts">
const props = defineProps<{
  avatarUrl: string
  copyright: string
}>()

const { t } = useI18n()

// 英雄图是首屏 LCP 元素：在 head 中预加载，让浏览器尽早发起请求，
// 不与 JS 解析/水合争抢发现时机。图片跨域取自 cn.bing.com，需带 crossorigin。
useHead(() => ({
  link: props.avatarUrl
    ? [{ rel: 'preload', as: 'image', href: props.avatarUrl, crossorigin: '' }]
    : [],
}))
</script>

<template>
  <div class="font-serif h-screen w-full relative overflow-hidden">
    <!-- 背景图片 -->
    <div class="inset-0 absolute z-0">
      <img
        v-if="avatarUrl"
        :src="avatarUrl"
        :alt="copyright || t('brand.brandTitle')"
        fetchpriority="high"
        loading="eager"
        decoding="async"
        class="h-full w-full transition-transform duration-10000 ease-in-out object-cover hover:scale-105"
      >
      <!-- 渐变叠加层 -->
      <div class="inset-0 absolute from-black/30 to-black/40 via-black/10 bg-gradient-to-b" />
    </div>

    <!-- 内容容器 -->
    <div class="px-4 flex flex-col h-full items-center justify-center relative z-10">
      <!-- 标题 -->
      <div class="mb-8 text-center animate-fade-in">
        <h1 class="text-4xl text-white font-bold text-shadow-lg mb-4 lg:text-7xl md:text-6xl">
          {{ t('brand.brandTitle') }}
        </h1>
        <p class="text-xl text-gray-200 text-shadow-md md:text-2xl">
          {{ t('home.subtitle') }}
        </p>
      </div>

      <!-- 版权信息 -->
      <div class="animate-slide-up text-center bottom-8 left-0 right-0 absolute">
        <div class="text-white text-shadow-md px-6 py-3 border border-white/20 rounded-full bg-black/30 inline-block transition-all duration-300 backdrop-blur-sm hover:bg-black/50 hover:scale-105">
          {{ copyright }}
        </div>
      </div>

      <!-- 底部操作按钮：默认"浏览画廊"，页面可通过 actions 插槽追加自定义操作 -->
      <div class="animate-slide-up-delay flex gap-4 bottom-24 left-0 right-0 justify-center absolute">
        <slot name="actions">
          <NuxtLink
            to="/gallery"
            class="text-white font-medium px-8 py-3 border border-white/30 rounded-full bg-white/20 transition-all duration-300 backdrop-blur-sm hover:bg-white/30 hover:shadow-lg hover:scale-105"
          >
            {{ t('common.browseGallery') }}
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

/* LCP 候选注册规则：改变不透明度的入场动画（opacity 0→1）会使文本在首屏
   不被注册为 LCP 候选；而全屏英雄图又按规范被排除（面积=视口），
   会导致 Lighthouse NO_LCP。因此入场动效只保留位移、不改不透明度，
   元素首帧即可见，正常注册候选。 */
@keyframes fadeIn {
  from {
    transform: translateY(20px);
  }
  to {
    transform: translateY(0);
  }
}

@keyframes slideUp {
  from {
    transform: translateY(30px);
  }
  to {
    transform: translateY(0);
  }
}

.animate-fade-in {
  animation: fadeIn 1s ease-out both;
}

.animate-slide-up {
  animation: slideUp 1s ease-out 0.3s both;
}

.animate-slide-up-delay {
  animation: slideUp 1s ease-out 0.6s both;
}
</style>
