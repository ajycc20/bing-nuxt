<script setup lang="ts">
definePageMeta({
  layout: 'default',
})

const route = useRoute()
useSiteSeo({
  title: computed(() => `壁纸画廊 第 ${String(route.params.page || '1')} 页`),
  description: '按日期归档浏览全部 Bing 每日壁纸，支持按年份、月份与关键词筛选。',
})
</script>

<template>
  <GalleryBrowser />
</template>
