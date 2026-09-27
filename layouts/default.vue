<script setup lang="ts">
import { Analytics } from '@vercel/analytics/nuxt'
import { navigationItems } from '~/config/navigation'
</script>

<template>
  <div>
    <NavHeader :items="navigationItems" />
    <slot />
    <Analytics />
  </div>
</template>
