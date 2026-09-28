<script setup lang="ts">
import type { DateDetailResponse } from '~/types'

definePageMeta({
  layout: 'default',
})

// 路由参数：严格日期键，由服务端再次校验
const route = useRoute()
const dateKey = computed(() => String(route.params.date || ''))

// SSR 顶层 await：首屏 HTML 直出 UHD 主图与完整元数据，
// 客户端复用 payload，无二次请求。
const { data, error } = await useAsyncData<DateDetailResponse>(
  `date-${dateKey.value}`,
  () => $fetch<DateDetailResponse>(`/api/date/${dateKey.value}`),
)

// 非法 / 不存在日期：服务端接口返回 404。这里显式抛出，
// 使页面本身也以 404 状态码响应，而非 200 外壳里包错误载荷。
const { locale, t } = useI18n()

if (error.value || !data.value) {
  throw createError({
    statusCode: error.value?.statusCode ?? 404,
    statusMessage: error.value?.statusMessage
      || t('detail.notFound', { date: dateKey.value }),
    fatal: true,
  })
}

const image = computed(() => data.value?.image ?? null)
const prevDateKey = computed(() => data.value?.prevDateKey ?? null)
const nextDateKey = computed(() => data.value?.nextDateKey ?? null)

// 上一日 / 下一日日期键（yyyyMMdd）格式化为本地化短日期
function formatKeyLabel(key: string | null) {
  if (!key)
    return ''
  const date = new Date(`${key}T00:00:00Z`)
  if (Number.isNaN(date.getTime()))
    return key
  return new Intl.DateTimeFormat(
    locale.value === 'en' ? 'en-US' : 'zh-CN',
    { month: 'short', day: 'numeric', timeZone: 'UTC' },
  ).format(date)
}
const prevDateLabel = computed(() => formatKeyLabel(prevDateKey.value))
const nextDateLabel = computed(() => formatKeyLabel(nextDateKey.value))

// 主图：优先 UHD，缺失时退回全尺寸
const previewSrc = computed(() => (image.value ? getPreviewSrc(image.value) : ''))

// og 分享图固定用 1080p 全尺寸，避免拉取 5MB 的 UHD 原图
const ogImageSrc = computed(() => (image.value ? getOgImageSrc(image.value) : ''))

// 日期展示本地化：中文“2024年3月15日”，英文“March 15, 2024”
const displayDate = computed(() => {
  const date = new Date(`${dateKey.value}T00:00:00Z`)
  if (Number.isNaN(date.getTime()))
    return dateKey.value
  return new Intl.DateTimeFormat(
    locale.value === 'en' ? 'en-US' : 'zh-CN',
    { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' },
  ).format(date)
})

// SEO：标题 / 描述 / 社交卡片 / canonical 统一收口
const pageTitle = computed(() => image.value?.copyright || dateKey.value)
const pageDescription = computed(() => t('detail.description', {
  date: displayDate.value,
  copyright: image.value?.copyright || '',
}))

const { canonical } = useSiteSeo({
  title: pageTitle,
  description: pageDescription,
  type: 'article',
})

// 社交分享图：复用 SSR 已取到的当日主图与标题，defineOgImage 自动注入
// og:image / twitter:image（故 useSiteSeo 不再传 image，避免重复标签）。
// 同首页：SSR 顶层 await 后数据已就绪，直接取值传入，props 随 URL 编码
defineOgImage('Detail.takumi', {
  imageSrc: ogImageSrc.value,
  title: pageTitle.value,
  dateLabel: displayDate.value,
}, {
  cacheMaxAgeSeconds: 86400,
})

// JSON-LD：CollectionPage 承载 ImageObject，供 Rich Results 校验
const jsonLd = computed(() => ({
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  'name': pageTitle.value,
  'description': pageDescription.value,
  'url': canonical.value,
  'inLanguage': 'zh-CN',
  'mainEntity': {
    '@type': 'ImageObject',
    'name': image.value?.copyright || dateKey.value,
    'caption': image.value?.title || '',
    'contentUrl': previewSrc.value,
    'uploadDate': dateKey.value,
  },
}))

useHead(() => ({
  script: [{ type: 'application/ld+json', innerHTML: JSON.stringify(jsonLd.value) }],
}))
</script>

<template>
  <div class="px-4 py-20 min-h-screen from-black/80 to-black/90 bg-gradient-to-b">
    <div class="mx-auto max-w-5xl">
      <!-- 日期与标题 -->
      <div class="mb-10 text-center animate-fade-in">
        <p class="text-blue-300 mb-3">
          {{ displayDate }}
        </p>
        <h1 class="text-3xl text-white font-bold font-serif mb-3 md:text-4xl">
          {{ image?.copyright || dateKey }}
        </h1>
        <p v-if="image?.title" class="text-lg text-gray-300">
          {{ image.title }}
        </p>
      </div>

      <!-- UHD 主图：SSR 直出，带原图链接兜底 -->
      <div class="rounded-xl bg-black/30 shadow-2xl overflow-hidden">
        <img
          :src="previewSrc"
          :alt="image?.copyright || dateKey"
          decoding="async"
          class="w-full object-contain"
        >
      </div>

      <!-- 操作区：下载走 /download 代理（302 到 Bing CDN，带规范文件名） -->
      <div class="mt-6 flex flex-wrap gap-4 items-center justify-center">
        <a
          :href="`/download/${dateKey}`"
          class="text-white px-6 py-3 rounded-full bg-blue-600 inline-flex gap-2 transition items-center hover:bg-blue-500 hover:scale-105"
        >
          <div class="i-material-symbols:desktop-windows h-5 w-5" />
          {{ t('detail.downloadLandscape') }}
        </a>
        <a
          :href="`/download/${dateKey}?orientation=portrait`"
          class="text-white px-6 py-3 rounded-full bg-blue-600 inline-flex gap-2 transition items-center hover:bg-blue-500 hover:scale-105"
        >
          <div class="i-material-symbols:smartphone h-5 w-5" />
          {{ t('detail.downloadPortrait') }}
        </a>
        <a
          v-if="image"
          :href="getPreviewSrc(image)"
          target="_blank"
          rel="noopener noreferrer"
          class="text-white px-6 py-3 rounded-full bg-white/20 inline-flex gap-2 transition items-center backdrop-blur-sm hover:bg-white/30 hover:scale-105"
        >
          <div class="i-material-symbols:open-in-new h-5 w-5" />
          {{ t('detail.viewOriginal') }}
        </a>
        <NuxtLink
          to="/gallery"
          class="text-white px-6 py-3 rounded-full bg-white/20 inline-flex gap-2 transition items-center backdrop-blur-sm hover:bg-white/30 hover:scale-105"
        >
          <div class="i-material-symbols:grid-view h-5 w-5" />
          {{ t('detail.backToGallery') }}
        </NuxtLink>
      </div>

      <!-- 上一日 / 下一日：导航到索引中实际有数据的相邻日期 -->
      <nav class="mt-12 flex gap-4 items-center justify-between" :aria-label="t('detail.dateNavAria')">
        <NuxtLink
          v-if="prevDateKey"
          :to="`/date/${prevDateKey}`"
          class="text-white px-5 py-3 rounded-full bg-white/10 inline-flex gap-2 transition items-center hover:bg-white/20"
        >
          <div class="i-material-symbols:chevron-left h-5 w-5" />
          {{ prevDateLabel }}
        </NuxtLink>
        <span v-else class="text-gray-500 px-5 py-3">{{ t('detail.earliest') }}</span>

        <NuxtLink
          v-if="nextDateKey"
          :to="`/date/${nextDateKey}`"
          class="text-white px-5 py-3 rounded-full bg-white/10 inline-flex gap-2 transition items-center hover:bg-white/20"
        >
          {{ nextDateLabel }}
          <div class="i-material-symbols:chevron-right h-5 w-5" />
        </NuxtLink>
        <span v-else class="text-gray-500 px-5 py-3">{{ t('detail.latest') }}</span>
      </nav>
    </div>
  </div>
</template>
