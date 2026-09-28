<script setup lang="ts">
import type { ImageInfoFull } from '~/types'
import { computed, ref, watch } from 'vue'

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

// 生成年份选项（从2020到当前年份）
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
// key 不含页码：翻页仅前端切片，不触发重新取数。
const { data: images, pending: loading, error, refresh } = await useAsyncData<ImageInfoFull[]>(
  'gallery',
  () => $fetch<ImageInfoFull[]>('/api/gallery', {
    params: {
      year: selectedYear.value,
      month: selectedMonth.value,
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

// 关键字过滤（作用于当前筛选下的全部图片）
const filteredImages = computed(() => {
  const list = images.value || []
  if (!searchQuery.value) {
    return list
  }
  const query = searchQuery.value.toLowerCase()
  return list.filter(image =>
    image.copyright?.toLowerCase().includes(query)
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

// 稳定 key：优先用日期，其次 imageKey，避免整表重渲染闪烁
const imageKeyOf = (image: ImageInfoFull) => image.fullstartdate?.slice(0, 8) || image.imageKey || image.hsh
</script>

<template>
  <div class="px-4 py-20 min-h-screen from-black/80 to-black/90 bg-gradient-to-b">
    <div class="mx-auto max-w-7xl">
      <!-- 页面标题 -->
      <div class="mb-12 text-center animate-fade-in">
        <h1 class="text-4xl text-white font-bold font-serif mb-4 md:text-5xl">
          {{ t('gallery.title') }}
        </h1>
        <p class="text-lg text-gray-300">
          {{ t('gallery.subtitle') }}
        </p>
      </div>

      <!-- 筛选区域 -->
      <div class="filter-container animate-slide-up mb-10 p-6 border border-white/20 rounded-2xl bg-white/10 shadow-xl backdrop-blur-sm">
        <h2 class="text-xl text-white font-serif mb-6">
          {{ t('gallery.filter') }}
        </h2>
        <div class="gap-6 grid grid-cols-1 md:grid-cols-3">
          <!-- 年份选择 -->
          <div class="space-y-2">
            <label class="text-sm text-gray-300 font-medium block" for="gallery-year">{{ t('gallery.year') }}</label>
            <div class="relative">
              <select
                id="gallery-year"
                v-model="selectedYear"
                class="text-white px-4 py-3 appearance-none border border-white/20 rounded-lg bg-white/10 w-full transition-all focus:outline-none hover:border-white/30 focus:ring-2 focus:ring-blue-400"
              >
                <option v-for="year in years" :key="year" :value="year">
                  {{ t('common.yearSuffix', { year }) }}
                </option>
              </select>
              <div class="pointer-events-none transform right-4 top-1/2 absolute -translate-y-1/2">
                <div class="i-material-symbols:expand-more text-gray-400 h-5 w-5" />
              </div>
            </div>
          </div>

          <!-- 月份选择 -->
          <div class="space-y-2">
            <label class="text-sm text-gray-300 font-medium block" for="gallery-month">{{ t('gallery.month') }}</label>
            <div class="relative">
              <select
                id="gallery-month"
                v-model="selectedMonth"
                class="text-white px-4 py-3 appearance-none border border-white/20 rounded-lg bg-white/10 w-full transition-all focus:outline-none hover:border-white/30 focus:ring-2 focus:ring-blue-400"
              >
                <option value="">
                  {{ t('gallery.wholeYear') }}
                </option>
                <option v-for="month in months" :key="month.value" :value="month.value">
                  {{ month.label }}
                </option>
              </select>
              <div class="pointer-events-none transform right-4 top-1/2 absolute -translate-y-1/2">
                <div class="i-material-symbols:expand-more text-gray-400 h-5 w-5" />
              </div>
            </div>
          </div>

          <!-- 搜索框 -->
          <div class="space-y-2">
            <label class="text-sm text-gray-300 font-medium block" for="gallery-search">{{ t('gallery.search') }}</label>
            <div class="relative">
              <div class="i-material-symbols:search text-gray-400 transform transition-colors left-4 top-1/2 absolute -translate-y-1/2" />
              <input
                id="gallery-search"
                v-model="searchQuery"
                type="text"
                :placeholder="t('gallery.searchPlaceholder')"
                class="text-white py-3 pl-10 pr-4 border border-white/20 rounded-lg bg-white/10 w-full transition-all focus:outline-none hover:border-white/30 focus:ring-2 focus:ring-blue-400"
              >
            </div>
          </div>
        </div>
      </div>

      <!-- 错误状态 -->
      <div v-if="error" class="text-red-300 py-20 text-center animate-fade-in">
        <div class="i-material-symbols:error-outline mx-auto mb-6 opacity-70 h-20 w-20" />
        <p class="text-xl">
          {{ t('gallery.loadFailed') }}
        </p>
        <button
          class="text-white mt-6 px-6 py-2 rounded-full bg-white/20 transition-colors hover:bg-white/30"
          @click="() => refresh()"
        >
          {{ t('common.retry') }}
        </button>
      </div>

      <!-- 加载状态 -->
      <div v-else-if="loading" class="py-20 flex flex-col items-center justify-center animate-pulse">
        <div class="mb-4 border-blue-400 border-b-2 border-t-2 rounded-full h-16 w-16 animate-spin" />
        <p class="text-lg text-white">
          {{ t('common.loading') }}
        </p>
      </div>

      <template v-else>
        <!-- 图片网格：卡片为真实链接，指向历史详情页，
             中键/右键新标签页打开与搜索引擎抓取均可正常工作 -->
        <div v-if="pagedImages.length > 0" class="gap-6 grid grid-cols-1 lg:grid-cols-4 md:grid-cols-3 sm:grid-cols-2">
          <NuxtLink
            v-for="(image, index) in pagedImages"
            :key="imageKeyOf(image)"
            :to="`/date/${image.imageKey}`"
            :aria-label="t('gallery.viewDetailAria', { copyright: image.copyright || image.imageKey })"
            class="group rounded-xl bg-black/30 block cursor-pointer transition-all duration-300 [aspect-ratio:16/9] relative overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-black hover:shadow-2xl hover:-translate-y-1"
          >
            <!-- 图片：容器 aspect-ratio 预留高度消除 CLS；
                 首屏前 4 张立即加载，其余懒加载；srcset 按视口选档 -->
            <img
              :src="image.urlLink"
              :srcset="getGallerySrcSet(image)"
              :sizes="GALLERY_SIZES"
              :alt="image.copyright"
              :loading="index < EAGER_IMAGE_COUNT ? 'eager' : 'lazy'"
              decoding="async"
              class="h-full w-full transition-transform duration-700 object-cover group-hover:scale-110"
            >

            <!-- 图片信息 -->
            <div class="text-white p-4 transition-all duration-300 bottom-0 left-0 right-0 absolute from-black/90 to-transparent bg-gradient-to-t">
              <h3 class="font-medium truncate">
                {{ image.copyright }}
              </h3>
              <p class="text-sm text-gray-300 mt-1">
                {{ image.imageKey }}
              </p>
            </div>

            <!-- 悬浮提示：纯视觉徽标 -->
            <div class="bg-black/50 opacity-0 flex pointer-events-none transition-opacity duration-300 items-center inset-0 justify-center absolute group-hover:opacity-100">
              <span class="text-black font-medium px-6 py-2 rounded-full bg-white scale-95 transform transition-transform group-hover:scale-100">
                {{ t('gallery.viewDetail') }}
              </span>
            </div>
          </NuxtLink>
        </div>

        <!-- 空状态 -->
        <div v-else class="text-gray-400 py-20 text-center animate-fade-in">
          <div class="i-material-symbols:photo mx-auto mb-6 opacity-50 h-20 w-20" />
          <p class="text-xl">
            {{ t('gallery.empty') }}
          </p>
          <p class="mt-2">
            {{ t('gallery.emptyHint') }}
          </p>
        </div>

        <!-- 分页 -->
        <nav
          v-if="totalPages > 1"
          class="mt-12 flex flex-wrap gap-2 items-center justify-center"
          :aria-label="t('gallery.pagination')"
        >
          <NuxtLink
            :to="`/gallery/${Math.max(1, safePage - 1)}`"
            class="disabled-link text-white px-3 py-2 rounded-lg bg-white/10 transition-colors hover:bg-white/20"
            :class="{ 'pointer-events-none opacity-40': safePage === 1 }"
            :aria-label="t('gallery.prevPage')"
            @click="markPaging"
          >
            <div class="i-material-symbols:chevron-left h-5 w-5" />
          </NuxtLink>

          <template v-for="item in pageNumbers" :key="String(item)">
            <span v-if="item === 'gap-l' || item === 'gap-r'" class="text-gray-400 px-2">…</span>
            <NuxtLink
              v-else
              :to="`/gallery/${item}`"
              class="px-3 rounded-lg inline-flex h-10 min-w-10 transition-colors items-center justify-center"
              :class="item === safePage
                ? 'bg-blue-500 text-white font-medium'
                : 'bg-white/10 text-white hover:bg-white/20'"
              @click="markPaging"
            >
              {{ item }}
            </NuxtLink>
          </template>

          <NuxtLink
            :to="`/gallery/${Math.min(totalPages, safePage + 1)}`"
            class="text-white px-3 py-2 rounded-lg bg-white/10 transition-colors hover:bg-white/20"
            :class="{ 'pointer-events-none opacity-40': safePage === totalPages }"
            :aria-label="t('gallery.nextPage')"
            @click="markPaging"
          >
            <div class="i-material-symbols:chevron-right h-5 w-5" />
          </NuxtLink>
        </nav>
      </template>
    </div>
  </div>
</template>

<style scoped>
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
  animation: fadeIn 0.6s ease-out forwards;
}

.animate-slide-up {
  animation: slideUp 0.8s ease-out forwards;
  opacity: 0;
}

/* 自定义下拉菜单样式 */
select {
  /* 移除默认箭头 */
  -webkit-appearance: none;
  -moz-appearance: none;
  appearance: none;
  background-image: none;
  cursor: pointer;
}

/* 下拉菜单选项样式 */
select option {
  background-color: rgba(15, 23, 42, 0.95);
  color: #f8fafc;
  padding: 8px 12px;
  border: none;
}

/* 下拉菜单悬停和选中样式 */
select option:hover,
select option:checked {
  background-color: rgba(59, 130, 246, 0.2);
  color: #f8fafc;
}

/* 搜索框焦点效果 */
input:focus {
  outline: none;
  box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.5);
}

/* 筛选器容器样式 */
.filter-container {
  transition: all 0.3s ease;
}

.filter-container:hover {
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
  transform: translateY(-1px);
}
</style>
