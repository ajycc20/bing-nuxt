<script setup lang="ts">
import type { NavigationOption } from '~/components/common/Navigation.vue'

definePageMeta({
  layout: 'default',
})
const { data: imageInfo } = await useFetch('/api/bing')
const avatarUrl = imageInfo.value!.urlLink
const copyright = imageInfo.value!.copyright

const tabs = computed<NavigationOption[]>(() => [
  {
    to: '/',
    name: 'Home',
  },
  {
    to: '/random',
    name: 'Random',
  },
])
// TODO: maybe keep layout for index page
</script>

<template>
  <!-- <Navigation :options="tabs" /> -->
  <DefaultPage :avatar-url="avatarUrl" :copyright="copyright" />
</template>
