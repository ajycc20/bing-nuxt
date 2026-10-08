<script setup lang="ts">
import type { ImageInfoFull } from '~/types'

// 每页条数
const PAGE_SIZE = 24

// 首屏立即加载的图片数（桌面端首行 4 张），其余懒加载
const EAGER_IMAGE_COUNT = 4

// 路由页码：/gallery/[page]
const route = useRoute()
const router = useRouter()
const rawPage = computed(() => Number(route.params.page))
const currentPage = computed(() => (Number.isInteger(rawPage.value) && rawPage.value >= 1 ? rawPage.value : 1))

// 筛选状态：年份默认初始化为当前年份，使服务端首屏即可带参直出
const currentYear = new Date().getFullYear()
const selectedYear = ref(currentYear.toString())
const selectedMonth = ref('')
const searchQuery = ref('')

// 生成年份选项（从 2020 到当前年份）
const years = computed(() => {
  const yearList: string[] = []
  for (let year = 2020; year <= currentYear; year++) {
    yearList.push(year.toString())
  }
  return yearList.reverse()
})

const { locale, t } = useI18n()

// 月份标签按当前语言本地化：中文“1月”，英文“Jan”。
// 用固定 UTC 日期取月份短名，避免时区/长度差异。
const months = computed(() => {
  const localeTag = locale.value === 'en' ? 'en-US' : 'zh-CN'
  return Array.from({ length: 12 }, (_, index) => {
    const monthNumber = index + 1
    const label = new Intl.DateTimeFormat(localeTag, { month: 'short', timeZone: 'UTC' })
      .format(Date.UTC(2000, index, 1))
    return { value: String(monthNumber).padStart(2, '0'), label }
  })
})

// SSR 首屏直出：setup 顶层 await，数据随 HTML 输出并写入 payload，
// hydration 时直接复用 payload，无二次请求。
// key 含筛选条件但不含页码：翻页仅前端切片，不触发重新取数。
const { data: images, pending: loading, error, refresh } = await useAsyncData<ImageInfoFull[]>(
  'gallery',
  () => $fetch<ImageInfoFull[]>('/api/gallery', {
    params: {
      year: selectedYear.value,
      month: selectedMonth.value || undefined,
    },
  }),
)

// 筛选变化：回到第 1 页并重新请求
watch([selectedYear, selectedMonth], () => {
  refresh()
  if (currentPage.value !== 1) {
    router.replace('/gallery/1')
  }
})

// 搜索时回到第 1 页（仅在当前不在第 1 页时改路由，避免多余历史记录）
watch(searchQuery, () => {
  if (currentPage.value !== 1) {
    router.replace('/gallery/1')
  }
})

// 翻页滚动管理：点击分页链接回顶；浏览器前进/后退时不干预，
// 交给 Nuxt 原生 scrollBehavior 恢复历史滚动位置。
const isPaging = ref(false)
function markPaging() {
  isPaging.value = true
}
watch(() => route.params.page, () => {
  if (import.meta.client && isPaging.value) {
    window.scrollTo({ top: 0, left: 0, behavior: 'smooth' })
  }
  isPaging.value = false
})

// 关键字过滤（作用于当前筛选下的全部图片：标题 / 版权地点 / 日期）
const filteredImages = computed(() => {
  const list = images.value || []
  if (!searchQuery.value) {
    return list
  }
  const query = searchQuery.value.toLowerCase()
  return list.filter(image =>
    image.title?.toLowerCase().includes(query)
    || image.copyright?.toLowerCase().includes(query)
    || image.imageKey?.toLowerCase().includes(query),
  )
})

// 分页
const totalPages = computed(() => Math.max(1, Math.ceil(filteredImages.value.length / PAGE_SIZE)))
const safePage = computed(() => Math.min(currentPage.value, totalPages.value))
const pagedImages = computed(() => {
  const start = (safePage.value - 1) * PAGE_SIZE
  return filteredImages.value.slice(start, start + PAGE_SIZE)
})

// 页码列表（最多显示 7 个，含首尾与当前页相邻）
const pageNumbers = computed(() => {
  const total = totalPages.value
  const current = safePage.value
  const delta = 1
  const range: number[] = []
  const left = Math.max(2, current - delta)
  const right = Math.min(total - 1, current + delta)
  range.push(1)
  for (let p = left; p <= right; p++) {
    range.push(p)
  }
  if (total > 1) {
    range.push(total)
  }
  // 去重并插入省略标记
  const result: Array<number | 'gap-l' | 'gap-r'> = []
  let prev = 0
  for (const p of range) {
    if (p - prev > 1) {
      result.push(prev === 0 ? 'gap-l' : 'gap-r')
    }
    result.push(p)
    prev = p
  }
  return result
})

/* 瀑布视图：每张卡片按日期派生稳定的跨行数，画面高低错落但不随机跳动 */
function masonrySpan(image: ImageInfoFull): number {
  const seed = Number((image.imageKey || '').slice(8)) || 1
  // 约对应 300 ~ 460px 高（行高 12px + gap）
  const spans = [26, 30, 34, 38] as const
  return spans[seed % spans.length]!
}

/* 收藏（heartBurst 为 composables 下独立具名导出，由 Nuxt 自动导入） */
const { has, toggle } = useFavorites()
const { toast } = useToast()

function isLiked(image: ImageInfoFull): boolean {
  return Boolean(image.imageKey) && has(image.imageKey!)
}

function onFav(ev: MouseEvent, image: ImageInfoFull) {
  if (!image.imageKey)
    return
  ev.preventDefault()
  ev.stopPropagation()
  const nowLiked = toggle(image.imageKey)
  const target = ev.currentTarget as HTMLElement
  const r = target.getBoundingClientRect()
  heartBurst(r.left + r.width / 2, r.top + r.height / 2)
  toast(nowLiked ? t('dock.favAdd') : t('dock.favRemove'), 'heart')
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

/* 月份徽标：MM 月 */
function monthBadge(w: ImageInfoFull): string {
  return w.imageKey ? `${Number(w.imageKey.slice(5, 7))}` : ''
}

// 稳定 key：优先用日期，其次 imageKey，避免整表重渲染闪烁
const imageKeyOf = (image: ImageInfoFull) => image.imageKey || image.fullstartdate || image.hsh

const ICONS = {
  heart: '<path d="M12 20s-7-4.3-9.3-8.6C1.2 8.2 3 5 6.2 5c1.9 0 3.2 1 4.3 2.5h3C14.6 6 15.9 5 17.8 5c3.2 0 5 3.2 3.5 6.4C19 15.7 12 20 12 20Z"/>',
  map: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11Z"/><circle cx="12" cy="10" r="2.5"/>',
  chevronL: '<path d="m15 18-6-6 6-6"/>',
  chevronR: '<path d="m9 18 6-6-6-6"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>',
  masonry: '<rect x="3" y="3" width="8" height="11" rx="1.5"/><rect x="13" y="3" width="8" height="7" rx="1.5"/><rect x="13" y="12" width="8" height="9" rx="1.5"/>',
}

// 网格 / 瀑布视图切换（纯前端状态，不影响数据与 URL）
const masonryMode = ref(false)
</script>

<template>
  <section class="page-view">
    <div class="container">
      <!-- 页头 -->
      <header class="reveal in page-head">
        <span class="ey">{{ t('gallery.headEy') }}</span>
        <h1>{{ t('gallery.headTitle') }}</h1>
        <p>{{ t('gallery.headBody') }}</p>
      </header>

      <!-- 筛选卡片：年 / 月 / 搜索 -->
      <div class="reveal in glass filter-card">
        <div class="relative">
          <select
            id="gallery-year"
            v-model="selectedYear"
            class="filter-select"
            :aria-label="t('gallery.year')"
          >
            <option v-for="year in years" :key="year" :value="year">
              {{ t('common.yearSuffix', { year }) }}
            </option>
          </select>
        </div>

        <div class="relative">
          <select
            id="gallery-month"
            v-model="selectedMonth"
            class="filter-select"
            :aria-label="t('gallery.month')"
          >
            <option value="">
              {{ t('gallery.wholeYear') }}
            </option>
            <option v-for="month in months" :key="month.value" :value="month.value">
              {{ month.label }}
            </option>
          </select>
        </div>

        <input
          id="gallery-search"
          v-model="searchQuery"
          type="search"
          class="filter-search"
          :placeholder="t('gallery.searchPlaceholder')"
          :aria-label="t('gallery.search')"
        >
      </div>

      <!-- 错误状态 -->
      <div v-if="error" class="reveal in state-card">
        <div class="state-icon i-material-symbols:error-outline" />
        <p>{{ t('gallery.loadFailed') }}</p>
        <button type="button" class="btn" @click="() => refresh()">
          {{ t('common.retry') }}
        </button>
      </div>

      <!-- 加载骨架 -->
      <div v-else-if="loading" class="w-grid">
        <div v-for="n in 8" :key="n" class="skeleton-card">
          <div class="skeleton-media" />
          <div class="skeleton-line w-2/3" />
          <div class="skeleton-line w-1/3" />
        </div>
      </div>

      <template v-else>
        <!-- 数量 + 视图切换 -->
        <div class="reveal in gallery-bar">
          <span class="tag">{{ filteredImages.length }} {{ t('gallery.countSuffix') }}</span>
          <div class="gallery-meta">
            <div class="view-toggle">
              <button
                type="button"
                :class="{ on: !masonryMode }"
                :title="t('gallery.gridMode')"
                :aria-label="t('gallery.gridMode')"
                :aria-pressed="!masonryMode"
                @click="masonryMode = false"
                v-html="ICONS.grid"
              />
              <button
                type="button"
                :class="{ on: masonryMode }"
                :title="t('gallery.masonryMode')"
                :aria-label="t('gallery.masonryMode')"
                :aria-pressed="masonryMode"
                @click="masonryMode = true"
                v-html="ICONS.masonry"
              />
            </div>
          </div>
        </div>

        <!-- 图片网格 -->
        <div v-if="pagedImages.length > 0" class="w-grid" :class="{ masonry: masonryMode }">
          <figure
            v-for="(image, index) in pagedImages"
            :key="imageKeyOf(image)"
            class="reveal in tilt w-card"
            :class="`d${(index % 4) + 1}`"
            :style="masonryMode ? { '--span': masonrySpan(image) } : undefined"
          >
            <NuxtLink
              v-ripple-nav
              :to="`/date/${image.imageKey}`"
              class="w-img"
              :aria-label="t('gallery.viewDetailAria', { copyright: image.copyright || image.imageKey })"
            >
              <img
                :src="getResizedImageUrl(image, '640x360')"
                :srcset="getGallerySrcSet(image)"
                :sizes="GALLERY_SIZES"
                :alt="image.copyright || image.title"
                :loading="index < EAGER_IMAGE_COUNT ? 'eager' : 'lazy'"
                decoding="async"
              >
              <div class="w-grad" />
              <span class="tag w-cat">{{ monthBadge(image) }} · {{ image.imageKey?.slice(0, 4) }}</span>
              <span class="w-copy">© {{ creditName(image).split(' ').slice(-1)[0] }}</span>
            </NuxtLink>
            <button
              type="button"
              class="w-fav"
              :class="{ liked: isLiked(image) }"
              :title="t('home.favorite')"
              :aria-pressed="isLiked(image)"
              @click="onFav($event, image)"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" v-html="ICONS.heart" />
            </button>
            <figcaption>
              <h3>{{ image.title || placeShort(image) }}</h3>
              <p>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" v-html="ICONS.map" />
                {{ placeShort(image) }}
              </p>
              <time>{{ image.imageKey }}</time>
            </figcaption>
          </figure>
        </div>

        <!-- 空状态 -->
        <div v-else class="state-card reveal in">
          <div class="state-icon i-material-symbols:photo-camera-back" />
          <p>{{ t('gallery.empty') }}</p>
          <p class="state-sub">
            {{ t('gallery.emptyHint') }}
          </p>
        </div>

        <!-- 分页 -->
        <nav
          v-if="totalPages > 1"
          class="reveal in pager"
          :aria-label="t('gallery.pagination')"
        >
          <NuxtLink
            v-ripple-nav
            :to="`/gallery/${Math.max(1, safePage - 1)}`"
            class="pg"
            :class="{ 'pointer-events-none opacity-40': safePage === 1 }"
            :aria-label="t('gallery.prevPage')"
            @click="markPaging"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" v-html="ICONS.chevronL" />
          </NuxtLink>

          <template v-for="item in pageNumbers" :key="String(item)">
            <span v-if="item === 'gap-l' || item === 'gap-r'" class="pg-gap">…</span>
            <NuxtLink
              v-else
              v-ripple-nav
              :to="`/gallery/${item}`"
              class="pg"
              :class="{ cur: item === safePage }"
              :aria-current="item === safePage ? 'page' : undefined"
              @click="markPaging"
            >
              {{ item }}
            </NuxtLink>
          </template>

          <NuxtLink
            v-ripple-nav
            :to="`/gallery/${Math.min(totalPages, safePage + 1)}`"
            class="pg"
            :class="{ 'pointer-events-none opacity-40': safePage === totalPages }"
            :aria-label="t('gallery.nextPage')"
            @click="markPaging"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" v-html="ICONS.chevronR" />
          </NuxtLink>
        </nav>

        <footer class="mini-footer">
          <span>{{ t('gallery.footerCount', { total: filteredImages.length, page: safePage, pages: totalPages }) }}</span>
          <span>{{ t('gallery.footerHint') }}</span>
        </footer>
      </template>
    </div>
  </section>
</template>
