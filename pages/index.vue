<script setup lang="ts">
definePageMeta({
  layout: 'default',
  prerender: true,
})

const { image, avatarUrl, copyright, error, pending, refresh } = useImageInfo({
  api: '/api/bing',
  key: 'homeImage',
})

useSiteSeo({
  title: '',
  description: computed(() => (copyright.value ? `今日 Bing 每日壁纸：${copyright.value}` : '')),
  image: computed(() => image.value ? getPreviewSrc(image.value) : ''),
})

async function retry() {
  await refresh()
}
</script>

<template>
  <DefaultPage
    :avatar-url="avatarUrl"
    :copyright="copyright"
  >
    <template #actions>
      <button
        v-if="error"
        type="button"
        class="text-white font-medium px-8 py-3 border border-white/30 rounded-full bg-white/20 transition-all duration-300 backdrop-blur-sm hover:bg-white/30 disabled:opacity-60 disabled:cursor-wait hover:shadow-lg hover:scale-105 disabled:hover:scale-100"
        :disabled="pending"
        @click="retry"
      >
        {{ pending ? '加载中…' : '加载失败，点击重试' }}
      </button>
      <NuxtLink
        v-else
        to="/gallery"
        class="text-white font-medium px-8 py-3 border border-white/30 rounded-full bg-white/20 transition-all duration-300 backdrop-blur-sm hover:bg-white/30 hover:shadow-lg hover:scale-105"
      >
        浏览画廊
      </NuxtLink>
    </template>
  </DefaultPage>
</template>
