<script setup lang="ts">
const { locale, changeLocale } = useLocale()
const { t } = useI18n()

// 本站仅中英两种语言，切换按钮在两者间对调
const targetCode = computed(() => (locale.value === 'en' ? 'zh-CN' : 'en'))
// 按钮上展示“切换后将进入的语言”：中文环境显示 EN，英文环境显示 中
const targetLabel = computed(() => (locale.value === 'en' ? '中' : 'EN'))
</script>

<template>
  <button
    type="button"
    class="text-sm text-white px-3 py-2 rounded-full bg-white/10 inline-flex gap-1 transition-colors items-center hover:bg-white/20"
    :aria-label="t('langSwitcher.label')"
    @click="changeLocale(targetCode)"
  >
    <div class="i-material-symbols:translate h-5 w-5" aria-hidden="true" />
    <span>{{ targetLabel }}</span>
  </button>
</template>
