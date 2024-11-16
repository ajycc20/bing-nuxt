<script setup lang="ts">
definePageMeta({
  layout: 'default',
  prerender: true,
})

const { avatarUrl, copyright } = useImageInfo({
  api: '/api/bing',
  key: 'homeImage',
})
</script>

<template>
  <DefaultPage
    :avatar-url="avatarUrl"
    :copyright="copyright"
  />
</template>
