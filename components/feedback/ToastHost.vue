<script setup lang="ts">
import type { ToastType } from '~/composables/useToast'

const { toasts } = useToast()

const icons: Record<ToastType, string> = {
  heart: '<path d="M12 21s-7.5-4.6-10-9.2C.4 8.5 2.3 5 5.7 5c2 0 3.4 1.1 4.3 2.6h4C14.9 6.1 16.3 5 18.3 5 21.7 5 23.6 8.5 22 11.8 19.5 16.4 12 21 12 21Z"/>',
  ok: '<path d="m4.5 12.5 5 5 10-11"/>',
  bell: '<path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/>',
  dice: '<circle cx="8" cy="8" r="1.6"/><circle cx="16" cy="16" r="1.6"/><circle cx="16" cy="8" r="1.6"/><circle cx="8" cy="16" r="1.6"/>',
  check: '<path d="M4 7a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1H6v9h9v1a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7Z"/><path d="M8 12h10M15 9l3 3-3 3"/>',
  download: '<path d="M12 3v10m0 0 4-4m-4 4-4-4M5 19h14"/>',
}

const filled: ToastType[] = ['heart', 'dice']
</script>

<template>
  <div class="toast-wrap" aria-live="polite" aria-atomic="false">
    <div
      v-for="item in toasts"
      :key="item.id"
      class="toast"
      :class="[item.type === 'heart' ? 'like' : '', item.leaving ? 'out' : '']"
    >
      <span class="ti">
        <svg
          viewBox="0 0 24 24"
          :fill="filled.includes(item.type) ? 'currentColor' : 'none'"
          :stroke="filled.includes(item.type) ? 'none' : 'currentColor'"
          :stroke-width="item.type === 'ok' ? 3 : 2.4"
          v-html="icons[item.type]"
        />
      </span>
      <span>{{ item.message }}</span>
    </div>
  </div>
</template>
