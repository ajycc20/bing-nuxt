<template>
  <!-- 输出 <link rel="manifest" href="/manifest.webmanifest">，
       使站点可被识别为 PWA（图标/名称/配色来自 nuxt.config 的 pwa.manifest） -->
  <VitePwaManifest />
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
