<script setup lang="ts">
import type { ImageInfoFull } from '~/types'

definePageMeta({
  layout: 'default',
  prerender: true,
})

const { t } = useI18n()

/* 今日壁纸：SSR 直出，客户端复用 payload */
const { image, avatarUrl, copyright, pending, refresh } = await useImageInfo({
  api: '/api/bing',
  key: 'homeImage',
})

/* 近 7 日：取当年画廊（升序），末端最近 8 条里去掉与今日重复的，取前 7 */
const now = new Date()
const year = now.getFullYear()
const { data: galleryData } = await useAsyncData<ImageInfoFull[]>(
  'homeRecent',
  () => $fetch<ImageInfoFull[]>('/api/gallery', { params: { year } }),
)

const recent = computed<ImageInfoFull[]>(() => {
  const list = [...(galleryData.value || [])].sort((a, b) =>
    (a.imageKey! < b.imageKey! ? 1 : -1))
  const todayKey = image.value?.imageKey
  return list.filter(w => w.imageKey !== todayKey).slice(0, 7)
})

/* 编辑精选两张：今日 + 最近一张，真实图片、真实日期 */
const heroFeat = computed(() => image.value)
const secondFeat = computed(() => recent.value[1] || recent.value[0] || null)

/* 反馈 Toast */
const { toast } = useToast()

/* 收藏 */
const { has, toggle } = useFavorites()
const favKey = computed(() => image.value?.imageKey || '')
const liked = computed(() => Boolean(favKey.value) && has(favKey.value))

function onFavorite(ev: MouseEvent) {
  if (!favKey.value)
    return
  const nowLiked = toggle(favKey.value)
  const target = ev.currentTarget as HTMLElement
  const r = target.getBoundingClientRect()
  heartBurst(r.left + r.width / 2, r.top + r.height / 2)
  toast(nowLiked ? t('dock.favAdd') : t('dock.favRemove'), 'heart')
}

/* 下载 / 全屏 / 分享 */
function onDownload() {
  if (!image.value)
    return
  toast(t('home.downloadStarted'))
}

async function onFullscreen() {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen()
    }
    else {
      await document.documentElement.requestFullscreen()
      toast(t('home.fullscreenDone'), 'bell')
    }
  }
  catch {
    toast(t('home.fullscreenDone'), 'bell')
  }
}

async function onShare() {
  const url = typeof window !== 'undefined' ? window.location.href : ''
  const shareData = { title: image.value?.title || '', text: copyright.value, url }
  try {
    if (navigator.share) {
      await navigator.share(shareData)
      return
    }
    await navigator.clipboard.writeText(url)
    toast(t('home.shareDone'), 'heart')
  }
  catch {
    toast(t('home.shareNotSupported'), 'bell')
  }
}

/* 问候：按本地时段，onMounted 后计算，避免 SSR/水合不一致 */
const mounted = ref(false)
const hour = computed(() => (mounted.value ? now.getHours() : 12))
const greetEmoji = computed(() => {
  const h = hour.value
  if (h < 6)
    return '🌙'
  if (h < 11)
    return '🌅'
  if (h < 14)
    return '☀️'
  if (h < 18)
    return '🌤️'
  if (h < 22)
    return '🌆'
  return '🌙'
})
const greetText = computed(() => {
  const h = hour.value
  if (h < 6)
    return t('home.greetNight')
  if (h < 11)
    return t('home.greetMorning')
  if (h < 18)
    return t('home.greetAfternoon')
  if (h < 22)
    return t('home.greetEvening')
  return t('home.greetNight')
})
onMounted(() => {
  mounted.value = true
})

/* 横滑条带 */
const trackRef = ref<HTMLElement | null>(null)
function scrollStrip(dir: number) {
  trackRef.value?.scrollBy({ left: dir * 320, behavior: 'smooth' })
}

/* 工具：地点短名（版权串中去掉版权括号后的地点，取不到回退标题） */
function placeShort(w: ImageInfoFull): string {
  const c = w.copyright || ''
  const main = c.split(' (')[0] || ''
  const parts = main.split(/，|, /)
  return parts.length > 1 ? parts.slice(0, -1).join('，') : main || w.title || ''
}

/* 工具：版权中的摄影师署名 */
function creditName(w: ImageInfoFull): string {
  const m = w.copyright?.match(/\((?:©|Copyright)?\s*([^)\s][^)]*)\)/)
  return m ? m[1]!.replace(/\/Getty Images.*/, '') : 'Bing'
}

/* 工具：MM-DD 短日期 */
function mdDate(w: ImageInfoFull): string {
  return w.imageKey ? w.imageKey.slice(5) : ''
}

async function retry() {
  await refresh()
}

/* SEO */
useSiteSeo({
  title: '',
  description: computed(() => (copyright.value ? t('home.todayDescription', { copyright: copyright.value }) : '')),
})

// 今日壁纸可能随刷新更换，og 图与页面一致按天 ISR
defineOgImage('Home.takumi', {
  imageSrc: image.value ? getOgImageSrc(image.value) : '',
  copyright: copyright.value,
}, {
  cacheMaxAgeSeconds: 86400,
})

// LCP 英雄图预加载
useHead(() => ({
  link: avatarUrl.value
    ? [{ rel: 'preload', as: 'image', href: avatarUrl.value, crossorigin: '' }]
    : [],
}))

/* 图标 path */
const ICONS = {
  download: '<path d="M12 3v12m0 0 5-5m-5 5-5-5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  heart: '<path d="M12 20s-7-4.3-9.3-8.6C1.2 8.2 3 5 6.2 5c1.9 0 3.2 1 4.3 2.5h3C14.6 6 15.9 5 17.8 5c3.2 0 5 3.2 3.5 6.4C19 15.7 12 20 12 20Z"/>',
  expand: '<path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
  arrowR: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  chevronL: '<path d="m15 18-6-6 6-6"/>',
  chevronR: '<path d="m9 18 6-6-6-6"/>',
}
</script>

<template>
  <section class="page-view">
    <div class="container">
      <!-- 英雄卡：今日壁纸 -->
      <div v-if="image" class="reveal in hero-card">
        <div class="hero-media">
          <img :src="getPreviewSrc(image)" :alt="copyright || image.title" fetchpriority="high">
        </div>
        <div class="hero-veil" />
        <span class="hero-scrollcu">{{ t('home.scrollCue') }}<i /></span>
        <div class="hero-inner">
          <div class="hero-top">
            <span class="hero-date"><span class="live" />{{ image.imageKey }} · {{ t('home.today') }}</span>
            <span class="tag">{{ t('home.uhd') }}</span>
          </div>
          <div>
            <h2 class="hero-title">
              {{ image.title || placeShort(image) }}
            </h2>
            <span class="hero-place">{{ placeShort(image) }}</span>
            <p v-if="copyright" class="hero-desc">
              {{ copyright.split(' (')[0] }}
            </p>
          </div>
          <div class="hero-bottom">
            <div class="hero-actions">
              <a
                class="btn"
                :href="`/download/${image.imageKey}`"
                @click="onDownload"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" v-html="ICONS.download" />
                {{ t('home.download') }}
              </a>
              <button
                type="button"
                class="round-btn fav-btn"
                :class="{ liked }"
                :title="t('home.favorite')"
                :aria-pressed="liked"
                @click="onFavorite"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" v-html="ICONS.heart" />
              </button>
              <button type="button" class="round-btn" :title="t('home.fullscreen')" @click="onFullscreen">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" v-html="ICONS.expand" />
              </button>
              <button type="button" class="round-btn" :title="t('home.share')" @click="onShare">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" v-html="ICONS.share" />
              </button>
            </div>
            <div class="hero-copy">
              <img :src="avatarUrl" :alt="image.title">
              <span>
                {{ t('home.photoBy', { name: creditName(image) }) }}<br>
                © {{ placeShort(image) }} · {{ t('home.copyrightNote') }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- 今日加载失败 -->
      <div v-else class="hero-card reveal in" style="min-height:60vh;display:grid;place-items:center;text-align:center">
        <div>
          <p class="hero-title" style="font-size:24px">
            {{ t('home.retryFailed') }}
          </p>
          <button type="button" class="btn" style="margin-top:20px" :disabled="pending" @click="retry">
            {{ pending ? t('home.pending') : t('common.retry') }}
          </button>
        </div>
      </div>

      <!-- 问候 -->
      <div class="reveal greet">
        <span class="gmoji">{{ greetEmoji }}</span>
        <div>
          <b>{{ greetText }}</b>
          <p>{{ t('home.greetBody') }}</p>
        </div>
      </div>

      <!-- 近 7 日 -->
      <div class="section-title reveal">
        <div>
          <h2>{{ t('home.recentTitle') }}</h2>
          <div class="sub">
            {{ t('home.recentSub') }}
          </div>
        </div>
        <NuxtLink v-ripple-nav to="/gallery/1" class="link-more">
          {{ t('home.viewAll') }}
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" v-html="ICONS.arrowR" />
        </NuxtLink>
      </div>
      <div class="reveal strip">
        <button type="button" class="strip-arrow prev" :aria-label="t('gallery.prevPage')" @click="scrollStrip(-1)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" v-html="ICONS.chevronL" />
        </button>
        <div ref="trackRef" class="strip-track">
          <NuxtLink
            v-for="(w, i) in recent"
            :key="w.imageKey"
            v-ripple-nav
            :to="`/date/${w.imageKey}`"
            class="tilt strip-card"
          >
            <div class="sc-img">
              <img :src="getResizedImageUrl(w, '640x360')" :alt="w.copyright || w.title" loading="lazy">
              <div class="sc-grad" />
            </div>
            <span class="sc-num">D-{{ i + 1 }}</span>
            <div class="sc-body">
              <h3>{{ w.title || placeShort(w) }}</h3>
              <p>{{ placeShort(w) }} · {{ mdDate(w) }}</p>
            </div>
          </NuxtLink>
        </div>
        <button type="button" class="strip-arrow next" :aria-label="t('gallery.nextPage')" @click="scrollStrip(1)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" v-html="ICONS.chevronR" />
        </button>
      </div>

      <!-- 编辑精选专题 -->
      <div class="section-title reveal" style="margin-top:60px">
        <div>
          <h2>{{ t('home.featureTitle') }}</h2>
          <div class="sub">
            {{ t('home.featureSub') }}
          </div>
        </div>
      </div>

      <article v-if="heroFeat" class="reveal feature">
        <NuxtLink v-ripple-nav :to="`/date/${heroFeat.imageKey}`" class="tilt f-media">
          <img :src="getResizedImageUrl(heroFeat, '1280x720')" :alt="heroFeat.copyright || heroFeat.title" loading="lazy">
          <span class="tag glow f-badge">{{ t('home.featureK1') }}</span>
        </NuxtLink>
        <div class="f-body">
          <span class="f-k">{{ t('home.featureK1') }}</span>
          <h3>{{ t('home.featureH1') }}</h3>
          <p>{{ t('home.featureP1') }}</p>
          <NuxtLink v-ripple-nav :to="`/date/${heroFeat.imageKey}`" class="btn ghost">
            {{ t('home.enterFeature') }}
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" v-html="ICONS.arrowR" />
          </NuxtLink>
        </div>
      </article>

      <article v-if="secondFeat" class="feature reveal">
        <NuxtLink v-ripple-nav :to="`/date/${secondFeat.imageKey}`" class="f-media tilt">
          <img :src="getResizedImageUrl(secondFeat, '1280x720')" :alt="secondFeat.copyright || secondFeat.title" loading="lazy">
          <span class="tag glow f-badge">{{ t('home.featureK2') }}</span>
        </NuxtLink>
        <div class="f-body">
          <span class="f-k">{{ t('home.featureK2') }}</span>
          <h3>{{ t('home.featureH2') }}</h3>
          <p>{{ t('home.featureP2') }}</p>
          <NuxtLink v-ripple-nav :to="`/date/${secondFeat.imageKey}`" class="btn ghost">
            {{ t('home.enterFeature') }}
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" v-html="ICONS.arrowR" />
          </NuxtLink>
        </div>
      </article>

      <footer class="mini-footer">
        <span>{{ t('home.footerLine1') }}</span>
        <span>{{ t('home.footerLine2') }}</span>
      </footer>
    </div>
  </section>
</template>
