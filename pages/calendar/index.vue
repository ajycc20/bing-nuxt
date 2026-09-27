<script setup lang="ts">
// /calendar 入口：302 到当月独立路径，保证月份地址唯一、可被 CDN 单独缓存。
// 按 UTC 当月计算，与 /api/calendar 的月份合法性口径一致。
const now = new Date()
const currentMonth = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`

await navigateTo(`/calendar/${currentMonth}`, { redirectCode: 302 })
</script>

<template>
  <div />
</template>
