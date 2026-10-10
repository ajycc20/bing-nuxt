<script setup lang="ts">
import type { DateDetailResponse, ImageInfoFull } from '~/types'
import { buildMapUrl, parseCopyrightGeo } from '~/utils/geo-parse'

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

// 可用市场：随当前数据响应变化；兜底全量 6 个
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

// 从 copyright 启发式提取地理链与摄影师；识别不出地点时不显示地点行
const geo = computed(() => parseCopyrightGeo(image.value?.copyright))
const hasGeo = computed(() => geo.value.chain.length > 0)
const locationLabel = computed(() =>
  [geo.value.place, geo.value.admin, geo.value.country].filter(Boolean).join(' · '))
const mapUrl = computed(() =>
  buildMapUrl(geo.value.place || geo.value.chain.join(' ')))

// copyrightlink：Bing 提供的主题/地点搜索页链接（非摄影师主页）；
// 2023 年中以前的历史数据缺该字段，缺失时不渲染链接
const copyrightLink = computed(() => image.value?.copyrightlink || '')

const photographer = computed(() => {
  const m = image.value?.copyright?.match(/\((?:©|Copyright)?\s*([^)\s][^)]*)\)/)
  return m ? m[1]!.replace(/\/Getty Images.*/, '') : 'Bing'
})

// 相邻日完整记录：仅客户端补取，用于相邻卡片缩略图
const adjacent = ref<{ prev: ImageInfoFull | null, next: ImageInfoFull | null }>({
  prev: null,
  next: null,
})

async function loadAdjacent() {
  const keys = [prevDateKey.value, nextDateKey.value].filter(Boolean) as string[]
  const results = await Promise.allSettled(
    keys.map(key =>
      $fetch<DateDetailResponse>(`/api/date/${key}`).then(r => [key, r.image] as const)),
  )
  const map = new Map<string, ImageInfoFull>()
  results.forEach((r) => {
    if (r.status === 'fulfilled')
      map.set(r.value[0], r.value[1])
  })
  adjacent.value = {
    prev: prevDateKey.value ? map.get(prevDateKey.value) ?? null : null,
    next: nextDateKey.value ? map.get(nextDateKey.value) ?? null : null,
  }
}

if (import.meta.client)
  void loadAdjacent()

// 上一日 / 下一日日期键（yyyy-MM-dd）格式化为本地化短日期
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

// 下载链接：走 /download 代理，市场与横竖版通过 query 传递
function downloadHref(orientation: '' | 'portrait') {
  const params = new URLSearchParams()
  if (orientation)
    params.set('orientation', orientation)
  if (currentMarket.value !== 'CN')
    params.set('market', currentMarket.value)
  const qs = params.toString()
  return `/download/${dateKey.value}${qs ? `?${qs}` : ''}`
}

// 收藏 / 分享 / 全屏反馈
const { has, toggle } = useFavorites()
const { toast } = useToast()
const isLiked = computed(() => Boolean(image.value?.imageKey) && has(image.value!.imageKey!))

function onFav(ev: MouseEvent) {
  if (!image.value?.imageKey)
    return
  const nowLiked = toggle(image.value.imageKey)
  const target = ev.currentTarget as HTMLElement
  const r = target.getBoundingClientRect()
  heartBurst(r.left + r.width / 2, r.top + r.height / 2)
  toast(nowLiked ? t('dock.favAdd') : t('dock.favRemove'), 'heart')
}

async function onShare() {
  if (!image.value)
    return
  const shareData = {
    title: image.value.copyright || dateKey.value,
    text: image.value.title || '',
    url: window.location.href,
  }
  try {
    if (navigator.share) {
      await navigator.share(shareData)
      toast(t('detail.shared'), 'check')
    }
    else if (navigator.clipboard) {
      await navigator.clipboard.writeText(window.location.href)
      toast(t('detail.linkCopied'), 'check')
    }
  }
  catch {
    // 用户取消分享无需提示
  }
}

function onFullscreen() {
  const el = document.getElementById('dh-img')
  if (!el)
    return
  if (document.fullscreenElement) {
    void document.exitFullscreen()
  }
  else {
    void el.requestFullscreen?.()
    toast(t('detail.fullscreenHint'), 'check')
  }
}

function onDownload() {
  toast(t('detail.downloadStart'), 'download')
}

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
  <section class="page-view">
    <div class="container">
      <!-- 面包屑 -->
      <nav class="reveal in crumbs" aria-label="breadcrumb">
        <NuxtLink to="/">
          {{ t('detail.crumbHome') }}
        </NuxtLink>
        <span class="i-material-symbols:chevron-right" />
        <NuxtLink to="/gallery/1">
          {{ t('detail.crumbGallery') }}
        </NuxtLink>
        <span class="i-material-symbols:chevron-right" />
        <span>{{ dateKey }}</span>
      </nav>

      <!-- 主视觉 -->
      <div class="reveal in d-hero">
        <div id="dh-img" class="dh-img">
          <img
            v-if="image"
            :key="currentMarket"
            :src="previewSrc"
            :alt="image.copyright || dateKey"
            decoding="async"
            fetchpriority="high"
          >
        </div>
        <div class="dh-veil" />
        <div class="dh-body">
          <h1>{{ image?.title || image?.copyright || dateKey }}</h1>
          <div class="dh-meta">
            <span>
              <span class="i-material-symbols:calendar-month-outline" />
              {{ displayDate }}
            </span>
            <span v-if="hasGeo">
              <span class="i-material-symbols:location-on-outline" />
              {{ locationLabel }}
            </span>
            <span>
              <span class="i-material-symbols:photo-camera-outline" />
              {{ t('detail.creditBy', { name: photographer }) }}
              <a
                v-if="copyrightLink"
                class="credit-link"
                :href="copyrightLink"
                target="_blank"
                rel="noopener noreferrer"
                :aria-label="t('detail.creditLink')"
              >
                <span class="i-material-symbols:open-in-new-rounded" />
              </a>
            </span>
          </div>
        </div>
      </div>

      <!-- 地区切换：同一天不同 Bing 市场的壁纸 -->
      <div class="reveal in d-region">
        <div class="seg" role="group" :aria-label="t('detail.regionAria')">
          <button
            v-for="code in availableMarkets"
            :key="code"
            type="button"
            :class="{ on: code === currentMarket }"
            :aria-pressed="code === currentMarket"
            @click="switchMarket(code)"
          >
            {{ marketLabel(code) }}
          </button>
        </div>
        <span v-if="marketSwitching" class="region-hint">
          <span class="i-material-symbols:progress-activity" />
          {{ t('detail.switching') }}
        </span>
        <span v-else-if="marketError" class="region-hint err">
          {{ t('detail.switchFailed') }}
        </span>
      </div>

      <!-- 操作区 -->
      <div class="glass reveal in d-actions">
        <a class="btn" :href="downloadHref('')" @click="onDownload">
          <span class="i-material-symbols:desktop-windows" />
          {{ t('detail.downloadLandscape') }}
        </a>
        <a class="btn ghost" :href="downloadHref('portrait')" @click="onDownload">
          <span class="i-material-symbols:smartphone" />
          {{ t('detail.downloadPortrait') }}
        </a>
        <a
          v-if="image"
          class="btn ghost"
          :href="getPreviewSrc(image)"
          target="_blank"
          rel="noopener noreferrer"
        >
          <span class="i-material-symbols:open-in-new" />
          {{ t('detail.viewOriginal') }}
        </a>

        <button
          type="button"
          class="round-btn fav-btn"
          :class="{ liked: isLiked }"
          :aria-label="t('detail.favorite')"
          @click="onFav"
        >
          <span class="i-material-symbols:favorite" />
        </button>
        <button
          type="button"
          class="round-btn"
          :aria-label="t('detail.fullscreen')"
          @click="onFullscreen"
        >
          <span class="i-material-symbols:fullscreen" />
        </button>
        <button
          type="button"
          class="round-btn"
          :aria-label="t('detail.share')"
          @click="onShare"
        >
          <span class="i-material-symbols:share" />
        </button>
      </div>

      <!-- 故事 + 信息侧栏 -->
      <div class="d-grid">
        <article class="reveal in d-story">
          <h2>{{ t('detail.storyTitle') }}</h2>
          <p>
            {{ t('detail.storyP1', {
              place: locationLabel || t('detail.somewhere'),
              name: photographer,
            }) }}
          </p>
          <p>{{ t('detail.storyP2') }}</p>
          <blockquote>
            {{ t('detail.storyQuote') }}
          </blockquote>
          <p>{{ t('detail.storyP3') }}</p>
        </article>

        <aside class="glass reveal in d-side">
          <h3>{{ t('detail.infoTitle') }}</h3>
          <div class="info-row">
            <span>{{ t('detail.infoDate') }}</span>
            <b>{{ displayDate }}</b>
          </div>
          <div v-if="hasGeo" class="info-row">
            <span>{{ t('detail.infoPlace') }}</span>
            <b>{{ locationLabel }}</b>
          </div>
          <div class="info-row">
            <span>{{ t('detail.infoCredit') }}</span>
            <b>{{ photographer }}</b>
          </div>
          <div class="info-row">
            <span>{{ t('detail.infoQuality') }}</span>
            <b>{{ image?.UHDUrlLink ? 'UHD' : '1080p' }}</b>
          </div>
          <a
            v-if="hasGeo"
            class="map-card"
            :href="mapUrl"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span class="map-card-ico i-material-symbols:map-outline" />
            <span class="map-card-text">
              <b>{{ t('detail.viewMap') }}</b>
              <small>{{ locationLabel }}</small>
            </span>
            <span class="map-card-arrow i-material-symbols:arrow-outward-rounded" />
          </a>
        </aside>
      </div>

      <!-- 上一日 / 下一日 -->
      <nav class="reveal in adj" :aria-label="t('detail.dateNavAria')">
        <NuxtLink
          v-if="prevDateKey"
          v-ripple-nav
          :to="`/date/${prevDateKey}`"
          class="glass"
        >
          <img
            v-if="adjacent.prev"
            :src="getResizedImageUrl(adjacent.prev, '200x200')"
            alt=""
            loading="lazy"
          >
          <span class="adj-text">
            <span class="tag">{{ t('detail.prevDay') }}</span>
            <b>{{ adjacent.prev?.title || prevDateLabel }}</b>
            <small>{{ prevDateLabel }}</small>
          </span>
          <span class="arr i-material-symbols:arrow-back-ios-new" />
        </NuxtLink>
        <span v-else class="adj-text is-off">{{ t('detail.earliest') }}</span>

        <NuxtLink
          v-if="nextDateKey"
          v-ripple-nav
          :to="`/date/${nextDateKey}`"
          class="glass"
        >
          <span class="arr i-material-symbols:arrow-forward-ios" />
          <span class="adj-text right">
            <span class="tag">{{ t('detail.nextDay') }}</span>
            <b>{{ adjacent.next?.title || nextDateLabel }}</b>
            <small>{{ nextDateLabel }}</small>
          </span>
          <img
            v-if="adjacent.next"
            :src="getResizedImageUrl(adjacent.next, '200x200')"
            alt=""
            loading="lazy"
          >
        </NuxtLink>
        <span v-else class="adj-text is-off">{{ t('detail.latest') }}</span>
      </nav>
    </div>
  </section>
</template>
