<script setup lang="ts">
definePageMeta({
  layout: 'default',
})
const { data: imageInfo } = await useFetch('/api/random')
const avatarUrl = imageInfo.value!.urlLink
const copyright = imageInfo.value!.copyright
</script>

<template>
  <DefaultPage :avatar-url="avatarUrl" :copyright="copyright" />
</template>
