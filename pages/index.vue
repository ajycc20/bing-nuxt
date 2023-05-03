<template>
  <main
    class="relative flex flex-col items-center justify-center min-h-screen py-10"
  >
  <span v-if="isLoading">Loading</span>
  <img v-else :src="avatarUrl">
  </main>
</template>

<script setup lang="ts">
import { useImage } from '@vueuse/core'

const {data: imageInfo} = await useFetch('/api/bing');
const avatarUrl = imageInfo.value!.urlLink;
const { isLoading } = useImage({ src: avatarUrl })
</script>
