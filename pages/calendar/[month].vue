<script setup lang="ts">
definePageMeta({
  layout: 'default',
})

const route = useRoute()
const monthKey = computed(() => String(route.params.month || ''))

// SSR 顶层 await：月历首屏 HTML 直出，客户端复用 payload 无二次请求。
// 接口单条 ZRANGEBYSCORE，仅返回当月有图日期数组。
const { data, error } = await useAsyncData<string[]>(
  `calendar-${monthKey.value}`,
  () => $fetch<string[]>(`/api/calendar/${monthKey.value}`),
)

const { locale, t } = useI18n()

// 月份标签本地化（中文“2024 年 3 月”，英文“March 2024”），与
// CalendarMonth 内的标题保持同一口径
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

const dates = computed(() => data.value ?? [])

useSiteSeo({
  title: computed(() => t('calendar.seoTitle', { month: monthLabel.value })),
  description: computed(() => t('calendar.seoDescription', { month: monthLabel.value })),
})
</script>

<template>
  <div class="px-4 py-16 min-h-screen from-black/80 to-black/90 bg-gradient-to-b md:py-20">
    <div class="mx-auto max-w-3xl">
      <!-- 页面标题 -->
      <div class="mb-8 text-center animate-fade-in">
        <h1 class="sr-only">
          {{ t('calendar.titleSr') }}
        </h1>
        <p class="text-sm text-blue-300 tracking-widest uppercase">
          {{ t('calendar.eyebrow') }}
        </p>
      </div>

      <CalendarMonth :month-key="monthKey" :dates="dates" />

      <!-- 图例 -->
      <div class="text-sm text-gray-400 mt-8 flex flex-wrap gap-6 justify-center">
        <span class="inline-flex gap-2 items-center">
          <span class="rounded-full bg-blue-400 h-2.5 w-2.5" />
          {{ t('calendar.hasWallpaper') }}
        </span>
        <span class="inline-flex gap-2 items-center">
          <span class="border border-white/20 rounded border-dashed h-4 w-4" />
          {{ t('calendar.noWallpaper') }}
        </span>
      </div>
    </div>
  </div>
</template>
