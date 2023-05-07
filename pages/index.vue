<template>
  <div
    :style="{ backgroundImage: `url(${avatarUrl})` }"
    class="relative w-screen h-screen font-serif sm:text-xl md:text-2xl z-50 flex items-center justify-center"
  >
    {{ copyright }}
  </div>
</template>

<script setup lang="ts">
  definePageMeta({
    layout: 'default',
  });

  const { data: imageInfo } = await useFetch('/api/bing');
  const avatarUrl = imageInfo.value!.urlLink;
  const copyright = imageInfo.value!.copyright;
</script>
