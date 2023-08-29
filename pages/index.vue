<script setup lang="ts">
import type { NavigationOption } from '~/components/common/Navigation.vue'

definePageMeta({
  layout: 'default',
})
const { data: imageInfo } = await useFetch('/api/bing')
const { data: randomImageInfo } = await useFetch('/api/random')

let avatarUrl = imageInfo.value?.urlLink ?? ''
let copyright = imageInfo.value?.copyright ?? ''

if (!avatarUrl || !copyright) {
  if (randomImageInfo?.value) {
    avatarUrl = randomImageInfo.value.urlLink
    copyright = randomImageInfo.value.copyright
  }
  else {
    avatarUrl = ''
    copyright = ''
  }
}

const tabs = computed<NavigationOption[]>(() => {
  return [
    {
      to: '/',
      name: 'Home',
    },
    {
      to: '/random',
      name: 'Random',
    },
  ]
})
// TODO: maybe keep layout for index page
</script>

<template>
  <!-- <Navigation :options="tabs" /> -->
  <DefaultPage :avatar-url="avatarUrl" :copyright="copyright" />
</template>
