<script setup lang="ts">
import type { ImageInfoFull } from '~/types'

const props = defineProps<{
  /** 月份键 YYYY-MM */
  monthKey: string
  /** 当月有图日期列表（YYYY-MM-DD） */
  dates: string[]
  /** 当月完整壁纸记录，用于格位缩略图 */
  images: ImageInfoFull[]
}>()

const { locale, t, tm } = useI18n()

const year = computed(() => Number(props.monthKey.slice(0, 4)))
const month = computed(() => Number(props.monthKey.slice(5, 7)))

// 月份标题本地化：中文“2024 年 3 月”，英文“March 2024”
const monthLabel = computed(() => new Intl.DateTimeFormat(
  locale.value === 'en' ? 'en-US' : 'zh-CN',
  { year: 'numeric', month: 'long', timeZone: 'UTC' },
).format(Date.UTC(year.value, month.value - 1, 1)))

// 月历按周日起行：消息文件为周一起行的 7 项，将末尾“日”移到最前
const dowSource = computed(() => tm('calendar.weekdays') as string[])
const weekdayLabels = computed(() =>
  dowSource.value.length === 7
    ? [dowSource.value[6], ...dowSource.value.slice(0, 6)]
    : dowSource.value)

// 以下均按 UTC 计算：日期键本身无时区语义，SSR / CDN 缓存内容须与服务器时区无关。
const firstWeekday = computed(() =>
  new Date(Date.UTC(year.value, month.value - 1, 1)).getUTCDay())
const daysInThisMonth = computed(() =>
  new Date(Date.UTC(year.value, month.value, 0)).getUTCDate())

// 前置空位 + 自然日；0 表示空格位
const cells = computed<number[]>(() => [
  ...Array.from({ length: firstWeekday.value }, () => 0),
  ...Array.from({ length: daysInThisMonth.value }, (_, index) => index + 1),
])

function dateKeyOf(day: number) {
  return `${props.monthKey}-${String(day).padStart(2, '0')}`
}

// 日期 -> 壁纸记录映射，供缩略图与悬浮预览使用
const imageByDate = computed(() => {
  const map = new Map<string, ImageInfoFull>()
  for (const image of props.images) {
    if (image.imageKey) {
      map.set(image.imageKey, image)
    }
  }
  return map
})

const dateSet = computed(() => new Set(props.dates))
function hasImage(day: number) {
  return dateSet.value.has(dateKeyOf(day))
}

// 12 个月份 chips：同年切换；未来月份不渲染链接
const now = new Date()
const monthChips = computed(() => {
  const currentYear = now.getUTCFullYear()
  const currentMonth = now.getUTCMonth() + 1
  return Array.from({ length: 12 }, (_, index) => {
    const m = index + 1
    const future = (year.value === currentYear && m > currentMonth)
      || year.value > currentYear
    return {
      month: m,
      key: `${year.value}-${String(m).padStart(2, '0')}`,
      active: m === month.value,
      future,
    }
  })
})

// 月份导航：下一月不超过当前 UTC 月；上一月不早于 2020-01
const prevMonthKey = computed(() => {
  const prevYear = month.value === 1 ? year.value - 1 : year.value
  const prevMonth = month.value === 1 ? 12 : month.value - 1
  return prevYear < 2020 ? null : `${prevYear}-${String(prevMonth).padStart(2, '0')}`
})

const nextMonthKey = computed(() => {
  const nextYear = month.value === 12 ? year.value + 1 : year.value
  const nextMonth = month.value === 12 ? 1 : month.value + 1
  const currentYear = now.getUTCFullYear()
  const currentMonth = now.getUTCMonth() + 1
  const isFuture = nextYear > currentYear
    || (nextYear === currentYear && nextMonth > currentMonth)
  return isFuture ? null : `${nextYear}-${String(nextMonth).padStart(2, '0')}`
})

const todayKey = computed(() => {
  const y = now.getFullYear()
  const m = now.getMonth() + 1
  const d = now.getDate()
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
})

const imageCount = computed(() => props.dates.length)

// 悬浮预览：客户端交互，不参与 SSR 结构
const tipEl = ref<HTMLElement | null>(null)
function showTip(ev: MouseEvent, day: number) {
  const image = imageByDate.value.get(dateKeyOf(day))
  const tip = tipEl.value
  if (!image || !tip)
    return
  tip.innerHTML = `
    <img src="${getResizedImageUrl(image, '240x240')}" alt="">
    <strong>${image.title || ''}</strong>
    <small>${dateKeyOf(day)}</small>`
  tip.classList.add('in')
  moveTip(ev)
}
function moveTip(ev: MouseEvent) {
  const tip = tipEl.value
  if (!tip)
    return
  const x = Math.min(ev.clientX + 16, window.innerWidth - 180)
  const y = Math.max(ev.clientY - 90, 12)
  tip.style.transform = `translate(${x}px, ${y}px)`
}
function hideTip() {
  tipEl.value?.classList.remove('in')
}
</script>

<template>
  <div>
    <!-- 月份导航：每个月份路径独立，各自被 CDN 缓存 -->
    <div class="reveal in cal-bar">
      <div class="cal-nav">
        <NuxtLink
          v-if="prevMonthKey"
          v-ripple-nav
          :to="`/calendar/${prevMonthKey}`"
          class="glass icon-btn"
          :aria-label="t('calendar.prevMonth')"
        >
          <span class="i-material-symbols:chevron-left" />
        </NuxtLink>
        <span v-else class="icon-btn glass is-off" :aria-label="t('calendar.earliest')">
          <span class="i-material-symbols:chevron-left" />
        </span>

        <h2>{{ monthLabel }}</h2>

        <NuxtLink
          v-if="nextMonthKey"
          v-ripple-nav
          :to="`/calendar/${nextMonthKey}`"
          class="icon-btn glass"
          :aria-label="t('calendar.nextMonth')"
        >
          <span class="i-material-symbols:chevron-right" />
        </NuxtLink>
        <span v-else class="icon-btn glass is-off" :aria-label="t('calendar.latest')">
          <span class="i-material-symbols:chevron-right" />
        </span>
      </div>

      <NuxtLink v-ripple-nav class="btn ghost" to="/calendar">
        <span class="i-material-symbols:today-outline" />
        {{ t('calendar.backToday') }}
      </NuxtLink>
    </div>

    <!-- 同年 12 个月快捷切换 -->
    <div class="reveal in cal-month-chips">
      <template v-for="chip in monthChips" :key="chip.key">
        <NuxtLink
          v-if="!chip.future"
          v-ripple-nav
          :to="`/calendar/${chip.key}`"
          :class="{ on: chip.active }"
        >
          {{ chip.month }}
        </NuxtLink>
        <span v-else class="is-off">{{ chip.month }}</span>
      </template>
    </div>

    <!-- 月历格位 -->
    <div class="glass reveal in cal-grid">
      <div
        v-for="(label, index) in weekdayLabels"
        :key="`dow-${index}`"
        class="cal-dow"
      >
        {{ label }}
      </div>

      <template v-for="(day, index) in cells" :key="`cell-${index}`">
        <!-- 月初空位 -->
        <div v-if="day === 0" class="cal-day empty" />

        <!-- 有图日：缩略图 + 链接至详情页 -->
        <NuxtLink
          v-else-if="hasImage(day)"
          v-ripple-nav
          :to="`/date/${dateKeyOf(day)}`"
          class="cal-day has"
          :class="{ today: dateKeyOf(day) === todayKey }"
          @mouseenter="showTip($event, day)"
          @mousemove="moveTip"
          @mouseleave="hideTip"
        >
          <img
            v-if="imageByDate.get(dateKeyOf(day))"
            class="day-thumb"
            :src="getResizedImageUrl(imageByDate.get(dateKeyOf(day))!, '240x240')"
            alt=""
            loading="lazy"
            decoding="async"
          >
          <span class="d-num">{{ day }}</span>
          <span class="d-name">
            {{ imageByDate.get(dateKeyOf(day))?.title }}
          </span>
        </NuxtLink>

        <!-- 缺图日：置空不可点 -->
        <div v-else class="cal-day no-img">
          <span class="d-num">{{ day }}</span>
        </div>
      </template>
    </div>

    <!-- 悬浮预览气泡 -->
    <div ref="tipEl" class="cal-tip" aria-hidden="true" />

    <footer class="mini-footer">
      <span>{{ t('calendar.imageCount', { count: imageCount }) }}</span>
      <span>{{ t('calendar.footerHint') }}</span>
    </footer>
  </div>
</template>
