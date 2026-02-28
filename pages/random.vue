<script setup lang="ts">
definePageMeta({
  layout: 'default',
})

const { avatarUrl, copyright } = useImageInfo({
  api: '/api/random',
  key: 'randomImage',
  useCache: false,
})
</script>

<template>
  <DefaultPage
    :avatar-url="avatarUrl"
    :copyright="copyright"
  />
</template>
