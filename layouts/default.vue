<script setup lang="ts">
import { navigationItems } from '~/config/navigation'
import { Analytics } from '@vercel/analytics/nuxt'
</script>

<template>
  <div>
    <NavHeader :items="navigationItems" />
    <slot />
    <Analytics />
  </div>
</template>
