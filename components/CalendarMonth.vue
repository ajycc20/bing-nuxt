<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  /** 月份键 YYYY-MM */
  monthKey: string
  /** 当月有图日期列表（YYYY-MM-DD） */
  dates: string[]
}>()

const { locale, t, tm } = useI18n()

const year = computed(() => Number(props.monthKey.slice(0, 4)))
const month = computed(() => Number(props.monthKey.slice(5, 7)))

// 月份标题本地化：中文“2024 年 3 月”，英文“March 2024”
const monthLabel = computed(() => new Intl.DateTimeFormat(
  locale.value === 'en' ? 'en-US' : 'zh-CN',
  { year: 'numeric', month: 'long', timeZone: 'UTC' },
).format(Date.UTC(year.value, month.value - 1, 1)))

// 星期表头本地化（周一起行），来自消息文件 calendar.weekdays
const weekdayLabels = computed(() => tm('calendar.weekdays') as string[])

// 以下均按 UTC 计算：日期键本身无时区语义，SSR / CDN 缓存内容须与服务器时区无关。
// 当月第一天是星期几：0=周日 … 6=周六，月历按周一起行
const firstWeekday = computed(() => (new Date(Date.UTC(year.value, month.value - 1, 1)).getUTCDay() + 6) % 7)
const daysInThisMonth = computed(() => new Date(Date.UTC(year.value, month.value, 0)).getUTCDate())

// 前置空位 + 自然日；0 表示空格位
const cells = computed<number[]>(() => [
  ...Array.from({ length: firstWeekday.value }, () => 0),
  ...Array.from({ length: daysInThisMonth.value }, (_, index) => index + 1),
])

function dateKeyOf(day: number) {
  return `${props.monthKey}-${String(day).padStart(2, '0')}`
}

const dateSet = computed(() => new Set(props.dates))
function hasImage(day: number) {
  return dateSet.value.has(dateKeyOf(day))
}

// 月份导航：下一月不超过当前 UTC 月；上一月不早于 2020-01
const prevMonthKey = computed(() => {
  const prevYear = month.value === 1 ? year.value - 1 : year.value
  const prevMonth = month.value === 1 ? 12 : month.value - 1
  return prevYear < 2020 ? null : `${prevYear}-${String(prevMonth).padStart(2, '0')}`
})

const now = new Date()
const nextMonthKey = computed(() => {
  const nextYear = month.value === 12 ? year.value + 1 : year.value
  const nextMonth = month.value === 12 ? 1 : month.value + 1
  const currentYear = now.getUTCFullYear()
  const currentMonth = now.getUTCMonth() + 1
  const isFuture = nextYear > currentYear
    || (nextYear === currentYear && nextMonth > currentMonth)
  return isFuture ? null : `${nextYear}-${String(nextMonth).padStart(2, '0')}`
})

// 今日高亮按访问者本地日期；仅视觉标记，不影响结构与缓存
function isToday(day: number) {
  return now.getFullYear() === year.value
    && now.getMonth() + 1 === month.value
    && now.getDate() === day
}

const imageCount = computed(() => props.dates.length)
</script>

<template>
  <div>
    <!-- 月份导航：每个月份路径独立，各自被 CDN 缓存 -->
    <div class="mb-8 flex gap-4 items-center justify-between">
      <NuxtLink
        v-if="prevMonthKey"
        :to="`/calendar/${prevMonthKey}`"
        class="text-white px-4 py-2 rounded-full bg-white/10 inline-flex gap-1 transition-colors items-center hover:bg-white/20"
      >
        <span class="i-material-symbols:chevron-left h-5 w-5" />
        {{ t('calendar.prevMonth') }}
      </NuxtLink>
      <span v-else class="w-24" />

      <div class="text-center">
        <h2 class="text-2xl text-white font-bold font-serif md:text-3xl">
          {{ monthLabel }}
        </h2>
        <p class="text-sm text-gray-400 mt-1">
          {{ t('calendar.imageCount', { count: imageCount }) }}
        </p>
      </div>

      <NuxtLink
        v-if="nextMonthKey"
        :to="`/calendar/${nextMonthKey}`"
        class="text-white px-4 py-2 rounded-full bg-white/10 inline-flex gap-1 transition-colors items-center hover:bg-white/20"
      >
        {{ t('calendar.nextMonth') }}
        <span class="i-material-symbols:chevron-right h-5 w-5" />
      </NuxtLink>
      <span v-else class="w-24" />
    </div>

    <!-- 星期表头：周一起行 -->
    <div class="mb-2 gap-2 grid grid-cols-7">
      <div
        v-for="label in weekdayLabels"
        :key="label"
        class="text-sm text-gray-400 font-medium py-2 text-center"
      >
        {{ label }}
      </div>
    </div>

    <!-- 月历格位 -->
    <div class="gap-2 grid grid-cols-7">
      <template v-for="(day, index) in cells" :key="index">
        <!-- 月初空位 -->
        <div v-if="day === 0" class="rounded-lg bg-transparent aspect-square" />

        <!-- 有图日：链接至详情页 -->
        <NuxtLink
          v-else-if="hasImage(day)"
          :to="`/date/${dateKeyOf(day)}`"
          class="group border rounded-lg flex flex-col aspect-square transition-all duration-200 items-center justify-center relative"
          :class="isToday(day)
            ? 'border-blue-400 bg-blue-500/20 text-white hover:bg-blue-500/30'
            : 'border-white/10 bg-white/5 text-white hover:bg-white/15 hover:border-white/30'"
        >
          <span class="text-lg font-medium">{{ day }}</span>
          <span
            class="text-xs opacity-0 transition-opacity group-hover:opacity-100"
            :class="isToday(day) ? 'text-blue-200' : 'text-gray-300'"
          >
            {{ t('calendar.view') }}
          </span>
          <span class="rounded-full bg-blue-400 h-1.5 w-1.5 right-1.5 top-1.5 absolute" />
        </NuxtLink>

        <!-- 缺图日：置空不可点 -->
        <div
          v-else
          class="text-gray-600 border border-white/5 rounded-lg border-dashed flex aspect-square items-center justify-center"
        >
          <span>{{ day }}</span>
        </div>
      </template>
    </div>
  </div>
</template>
