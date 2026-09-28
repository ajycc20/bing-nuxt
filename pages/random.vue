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

const { t } = useI18n()

// 随机结果不稳定，禁止搜索引擎收录，避免与详情页重复内容竞争
useSiteSeo({
  title: computed(() => t('random.title')),
  description: computed(() => t('random.description')),
  image: computed(() => data.value ? getPreviewSrc(data.value) : ''),
  noindex: true,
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
        class="text-white font-medium px-8 py-3 border border-white/30 rounded-full bg-white/20 transition-all duration-300 backdrop-blur-sm hover:bg-white/30 disabled:opacity-60 disabled:cursor-wait hover:shadow-lg hover:scale-105 disabled:hover:scale-100"
        :disabled="switching"
        @click="nextImage"
      >
        {{ switching ? t('random.switching') : t('random.next') }}
      </button>
      <NuxtLink
        to="/gallery"
        class="text-white font-medium px-8 py-3 border border-white/30 rounded-full bg-white/20 transition-all duration-300 backdrop-blur-sm hover:bg-white/30 hover:shadow-lg hover:scale-105"
      >
        {{ t('common.browseGallery') }}
      </NuxtLink>
    </template>
  </DefaultPage>
</template>
