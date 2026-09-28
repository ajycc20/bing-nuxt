<script setup lang="ts">
import type { DateDetailResponse } from '~/types'

definePageMeta({
  layout: 'default',
})

const MARKET_NAMES: Record<string, { zh: string, en: string }> = {
  CN: { zh: '中国', en: 'China' },
  US: { zh: '美国', en: 'United States' },
  GB: { zh: '英国', en: 'United Kingdom' },
  JP: { zh: '日本', en: 'Japan' },
  DE: { zh: '德国', en: 'Germany' },
  FR: { zh: '法国', en: 'France' },
}

// 路由参数：严格日期键，由服务端再次校验
const route = useRoute()
const dateKey = computed(() => String(route.params.date || ''))

// SSR 顶层 await 恒取默认 CN 视图：ISR 只按路径存一份 HTML，避免地区参数
// 造成缓存串内容；海外地区在客户端挂载后按 ?market 就地切换。
const { data, error } = await useAsyncData<DateDetailResponse>(
  `date-${dateKey.value}`,
  () => $fetch<DateDetailResponse>(`/api/date/${dateKey.value}`),
)

const { locale, t } = useI18n()

if (error.value || !data.value) {
  throw createError({
    statusCode: error.value?.statusCode ?? 404,
    statusMessage: error.value?.statusMessage
      || t('detail.notFound', { date: dateKey.value }),
    fatal: true,
  })
}

// 当前市场：客户端初始跟随 URL 查询参数（SSR 数据本身仍是 CN）
const currentMarket = ref('CN')
const marketSwitching = ref(false)
const marketError = ref(false)

// 各市场壁纸本地缓存，切换回来时不重复请求
const marketCache = new Map<string, DateDetailResponse>()
marketCache.set('CN', data.value)

if (import.meta.client) {
  const initial = normalizeMarket(String(route.query.market || 'CN'))
  if (initial !== 'CN')
    void switchMarket(initial)
}

function normalizeMarket(raw: string): string {
  const code = raw.toUpperCase()
  return MARKET_NAMES[code] ? code : 'CN'
}

async function switchMarket(market: string) {
  if (market === currentMarket.value || marketSwitching.value)
    return

  marketSwitching.value = true
  marketError.value = false
  try {
    let resp = marketCache.get(market)
    if (!resp) {
      const query = market === 'CN' ? {} : { market }
      resp = await $fetch<DateDetailResponse>(`/api/date/${dateKey.value}`, { query })
      marketCache.set(market, resp)
    }
    currentMarket.value = market
    data.value = resp
  }
  catch {
    marketError.value = true
  }
  finally {
    marketSwitching.value = false
  }
}

// 可用市场：随当前数据响应变化（按需补取后可能变多）；兜底全量 6 个
const availableMarkets = computed(() => {
  const list = data.value?.availableMarkets ?? []
  return list.length ? list : Object.keys(MARKET_NAMES)
})

function marketLabel(code: string): string {
  const item = MARKET_NAMES[code]
  if (!item)
    return code
  return locale.value === 'en' ? item.en : item.zh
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

// SEO 恒以 CN 默认页为口径：canonical 指向无市场参数的纯路径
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

// 社交分享图：固定 CN 视图（SSR 直出），地区变体不产生独立 OG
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

      <!-- 地区切换：同一天不同 Bing 市场的壁纸 -->
      <div class="mb-6 flex justify-center">
        <div
          class="p-1 rounded-full bg-white/10 inline-flex flex-wrap gap-1 backdrop-blur-sm"
          role="group"
          :aria-label="t('detail.regionAria')"
        >
          <button
            v-for="code in availableMarkets"
            :key="code"
            type="button"
            class="text-sm px-4 py-2 rounded-full transition"
            :class="code === currentMarket
              ? 'bg-blue-600 text-white'
              : 'text-gray-300 hover:bg-white/10 hover:text-white'"
            :aria-pressed="code === currentMarket"
            @click="switchMarket(code)"
          >
            {{ marketLabel(code) }}
          </button>
        </div>
      </div>
      <p v-if="marketSwitching" class="text-sm text-blue-300 mb-4 text-center">
        {{ t('detail.switching') }}
      </p>
      <p v-else-if="marketError" class="text-sm text-red-400 mb-4 text-center">
        {{ t('common.retry') }}
      </p>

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
          :href="currentMarket === 'CN'
            ? `/download/${dateKey}`
            : `/download/${dateKey}?market=${currentMarket}`"
          class="text-white px-6 py-3 rounded-full bg-blue-600 inline-flex gap-2 transition items-center hover:bg-blue-500 hover:scale-105"
        >
          <div class="i-material-symbols:desktop-windows h-5 w-5" />
          {{ t('detail.downloadLandscape') }}
        </a>
        <a
          :href="currentMarket === 'CN'
            ? `/download/${dateKey}?orientation=portrait`
            : `/download/${dateKey}?orientation=portrait&market=${currentMarket}`"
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

      <!-- 上一日 / 下一日：导航到索引中实际有数据的相邻日期（始终 CN 默认视图） -->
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
