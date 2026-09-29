<script setup lang="ts">
import type { ImageInfoFull } from '~/types'

definePageMeta({
  layout: 'default',
})

const route = useRoute()
const monthKey = computed(() => String(route.params.month || ''))

// SSR 顶层 await：月历首屏 HTML 直出，客户端复用 payload 无二次请求。
// /api/calendar 负责月份合法性（非法 / 未来月份 404）；
// /api/gallery 提供当月完整图片记录，供格位渲染缩略图。
// 仅改前端组合调用，两个接口契约均保持不变。
const { data, error } = await useAsyncData<{
  dates: string[]
  images: ImageInfoFull[]
}>(
  `calendar-${monthKey.value}`,
  async () => {
    const [dates, images] = await Promise.all([
      $fetch<string[]>(`/api/calendar/${monthKey.value}`),
      $fetch<ImageInfoFull[]>('/api/gallery', {
        params: {
          year: monthKey.value.slice(0, 4),
          month: monthKey.value.slice(5, 7),
        },
      }),
    ])
    return { dates, images }
  },
)

const { locale, t } = useI18n()

// 月份标签本地化（中文“2024 年 3 月”，英文“March 2024”）
const monthLabel = computed(() => {
  const year = Number(monthKey.value.slice(0, 4))
  const month = Number(monthKey.value.slice(5, 7))
  return new Intl.DateTimeFormat(
    locale.value === 'en' ? 'en-US' : 'zh-CN',
    { year: 'numeric', month: 'long', timeZone: 'UTC' },
  ).format(Date.UTC(year, month - 1, 1))
})

// 非法 / 未来月份：接口 404，页面同步以 404 状态码响应
if (error.value) {
  throw createError({
    statusCode: error.value.statusCode ?? 404,
    statusMessage: error.value.statusMessage
      || t('calendar.notFound', { month: monthKey.value }),
    fatal: true,
  })
}

const dates = computed(() => data.value?.dates ?? [])
const images = computed(() => data.value?.images ?? [])

useSiteSeo({
  title: computed(() => t('calendar.seoTitle', { month: monthLabel.value })),
  description: computed(() => t('calendar.seoDescription', { month: monthLabel.value })),
})
</script>

<template>
  <section class="page-view">
    <div class="container">
      <header class="page-head reveal in">
        <span class="ey">{{ t('calendar.headEy') }}</span>
        <h1>{{ t('calendar.headTitle') }}</h1>
        <p>{{ t('calendar.headBody') }}</p>
      </header>

      <CalendarMonth
        :month-key="monthKey"
        :dates="dates"
        :images="images"
      />

      <!-- 图例 -->
      <div class="cal-legend reveal in">
        <span>
          <i class="lg-yes" />
          {{ t('calendar.hasWallpaper') }}
        </span>
        <span>
          <i class="lg-no" />
          {{ t('calendar.noWallpaper') }}
        </span>
      </div>
    </div>
  </section>
</template>
