<script setup lang="ts">
import { navigationItems } from '~/config/navigation'
</script>

<template>
  <div>
    <NavHeader :items="navigationItems" />
    <slot />
  </div>
</template>
