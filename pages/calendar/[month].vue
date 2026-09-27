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

// 非法 / 未来月份：接口 404，页面同步以 404 状态码响应
if (error.value) {
  throw createError({
    statusCode: error.value.statusCode ?? 404,
    statusMessage: error.value.statusMessage || `未找到 ${monthKey.value} 的月历`,
    fatal: true,
  })
}

const dates = computed(() => data.value ?? [])

const year = Number(monthKey.value.slice(0, 4))
const month = Number(monthKey.value.slice(5, 7))
const monthLabel = `${year} 年 ${month} 月`

useSiteSeo({
  title: `${monthLabel}壁纸月历`,
  description: `${monthLabel} Bing 每日壁纸月历，点击有图日期查看与下载当日高清壁纸。`,
})
</script>

<template>
  <div class="px-4 py-16 min-h-screen from-black/80 to-black/90 bg-gradient-to-b md:py-20">
    <div class="mx-auto max-w-3xl">
      <!-- 页面标题 -->
      <div class="mb-8 text-center animate-fade-in">
        <h1 class="sr-only">
          Bing 每日壁纸月历
        </h1>
        <p class="text-sm text-blue-300 tracking-widest uppercase">
          Bing Wallpaper Calendar
        </p>
      </div>

      <CalendarMonth :month-key="monthKey" :dates="dates" />

      <!-- 图例 -->
      <div class="text-sm text-gray-400 mt-8 flex flex-wrap gap-6 justify-center">
        <span class="inline-flex gap-2 items-center">
          <span class="rounded-full bg-blue-400 h-2.5 w-2.5" />
          有壁纸
        </span>
        <span class="inline-flex gap-2 items-center">
          <span class="border border-white/20 rounded border-dashed h-4 w-4" />
          暂无壁纸
        </span>
      </div>
    </div>
  </div>
</template>
