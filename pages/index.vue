<script setup lang="ts">
definePageMeta({
  layout: 'default',
  prerender: true,
})

const { avatarUrl, copyright, error, pending, refresh } = useImageInfo({
  api: '/api/bing',
  key: 'homeImage',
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
        class="px-8 py-3 bg-white/20 backdrop-blur-sm rounded-full border border-white/30 text-white font-medium transition-all duration-300 hover:bg-white/30 hover:scale-105 hover:shadow-lg disabled:cursor-wait disabled:opacity-60 disabled:hover:scale-100"
        :disabled="pending"
        @click="retry"
      >
        {{ pending ? '加载中…' : '加载失败，点击重试' }}
      </button>
      <NuxtLink
        v-else
        to="/gallery"
        class="px-8 py-3 bg-white/20 backdrop-blur-sm rounded-full border border-white/30 text-white font-medium transition-all duration-300 hover:bg-white/30 hover:scale-105 hover:shadow-lg"
      >
        浏览画廊
      </NuxtLink>
    </template>
  </DefaultPage>
</template>
