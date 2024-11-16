<script setup lang="ts">
definePageMeta({
  layout: 'default',
})

const hasCache = process.client && localStorage.getItem('preloadedImage') !== null

const { avatarUrl, copyright } = useImageInfo({
  api: '/api/random',
  key: 'randomImage',
  useCache: hasCache,
})

async function preloadNext() {
  try {
    const { data } = await useFetch('/api/random', {
      key: `preload-${Date.now()}`,
    })

    if (data.value && process.client) {
      localStorage.setItem('preloadedImage', JSON.stringify(data.value))
    }
  }
  catch (error) {
    console.error('Failed to preload:', error)
  }
}

watchEffect(() => {
  if (avatarUrl.value && process.client) {
    preloadNext()
  }
})
</script>

<template>
  <DefaultPage
    :avatar-url="avatarUrl"
    :copyright="copyright"
  />
</template>
