<script setup lang="ts">
import { Analytics } from '@vercel/analytics/nuxt'

const { t } = useI18n()

const showTop = ref(false)

function onScroll() {
  showTop.value = window.scrollY > 560
}

if (import.meta.client) {
  window.addEventListener('scroll', onScroll, { passive: true })
  onUnmounted(() => window.removeEventListener('scroll', onScroll))
}

function toTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
</script>

<template>
  <div>
    <!-- 液态背景：漂移渐变 blob + 网格 + 噪点 -->
    <div class="liquid-bg" aria-hidden="true">
      <div class="blob b1"></div>
      <div class="blob b2"></div>
      <div class="blob b3"></div>
      <div class="blob b4"></div>
    </div>
    <div class="grid-overlay" aria-hidden="true"></div>
    <svg class="noise" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <filter id="n">
        <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" />
      </filter>
      <rect width="100%" height="100%" filter="url(#n)" />
    </svg>

    <NavGlassDock />

    <slot />

    <FeedbackToastHost />

    <button
      type="button"
      class="back-top"
      :class="{ show: showTop }"
      :title="t('dock.backTop')"
      :aria-label="t('dock.backTop')"
      @click="toTop"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4">
        <path d="m18 15-6-6-6 6" />
      </svg>
    </button>

    <Analytics />
  </div>
</template>
