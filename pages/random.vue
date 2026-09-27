<script setup lang="ts">
import type { ImageInfoFull } from '~/types'

definePageMeta({
  layout: 'default',
})

// 首图在页面 setup 顶层 await：SSR 直出并写入 payload，客户端复用，
// 服务端与客户端首图一致，不存在 hydration mismatch
const { data } = await useFetch<ImageInfoFull>('/api/random', {
  key: 'randomImage',
})

// 客户端"预取一张、点击即换"
const { switching, nextImage } = useRandomPrefetch(data)
</script>

<template>
  <DefaultPage
    :avatar-url="data?.urlLink || ''"
    :copyright="data?.copyright || ''"
  >
    <template #actions>
      <button
        type="button"
        class="px-8 py-3 bg-white/20 backdrop-blur-sm rounded-full border border-white/30 text-white font-medium transition-all duration-300 hover:bg-white/30 hover:scale-105 hover:shadow-lg disabled:cursor-wait disabled:opacity-60 disabled:hover:scale-100"
        :disabled="switching"
        @click="nextImage"
      >
        {{ switching ? '换图中…' : '换一张' }}
      </button>
      <NuxtLink
        to="/gallery"
        class="px-8 py-3 bg-white/20 backdrop-blur-sm rounded-full border border-white/30 text-white font-medium transition-all duration-300 hover:bg-white/30 hover:scale-105 hover:shadow-lg"
      >
        浏览画廊
      </NuxtLink>
    </template>
  </DefaultPage>
</template>
