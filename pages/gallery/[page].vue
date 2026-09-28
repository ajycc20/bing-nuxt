<script setup lang="ts">
definePageMeta({
  layout: 'default',
})

const route = useRoute()
const { t } = useI18n()
useSiteSeo({
  title: computed(() => t('gallery.seoTitle', { page: String(route.params.page || '1') })),
  description: computed(() => t('gallery.seoDescription')),
})
</script>

<template>
  <GalleryBrowser />
</template>
