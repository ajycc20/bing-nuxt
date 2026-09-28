<script setup lang="ts">
definePageMeta({
  layout: 'default',
  prerender: true,
})

const { image, avatarUrl, copyright, error, pending, refresh } = await useImageInfo({
  api: '/api/bing',
  key: 'homeImage',
})

const { t } = useI18n()

useSiteSeo({
  title: '',
  description: computed(() => (copyright.value ? t('home.todayDescription', { copyright: copyright.value }) : '')),
})

// 社交分享图：复用 SSR 已取到的今日壁纸，defineOgImage 自动注入
// og:image / twitter:image 元信息（故 useSiteSeo 不再传 image，避免重复标签）。
// 图片缺失时不注入，爬虫回退到页面正文主图。
// 上方已顶层 await 数据，此处取当前值传入普通对象：
// props 会随 og URL 编码，独立的图片请求无需回读本次渲染的临时状态。
defineOgImage('Home.takumi', {
  imageSrc: image.value ? getOgImageSrc(image.value) : '',
  copyright: copyright.value,
}, {
  // 今日壁纸可能随刷新更换，og 图与页面一致按天 ISR
  cacheMaxAgeSeconds: 86400,
})

async function retry() {
  await refresh()
}
</script>

<template>
  <DefaultPage
    :avatar-url="avatarUrl"
    :copyright="copyright"
  >
    <template #actions>
      <button
        v-if="error"
        type="button"
        class="text-white font-medium px-8 py-3 border border-white/30 rounded-full bg-white/20 transition-all duration-300 backdrop-blur-sm hover:bg-white/30 disabled:opacity-60 disabled:cursor-wait hover:shadow-lg hover:scale-105 disabled:hover:scale-100"
        :disabled="pending"
        @click="retry"
      >
        {{ pending ? t('home.pending') : t('home.retryFailed') }}
      </button>
      <NuxtLink
        v-else
        to="/gallery"
        class="text-white font-medium px-8 py-3 border border-white/30 rounded-full bg-white/20 transition-all duration-300 backdrop-blur-sm hover:bg-white/30 hover:shadow-lg hover:scale-105"
      >
        {{ t('common.browseGallery') }}
      </NuxtLink>
    </template>
  </DefaultPage>
</template>
