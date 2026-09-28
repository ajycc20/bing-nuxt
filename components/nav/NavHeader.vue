<script setup lang="ts">
import type { NavigationItem } from '~/config/navigation'
import { onMounted, onUnmounted, ref } from 'vue'

defineProps<{
  items: NavigationItem[]
}>()

const { t } = useI18n()

const isVisible = ref(false)
const lastScrollY = ref(0)

// 处理滚动事件
function handleScroll() {
  const currentScrollY = window.scrollY

  // 当滚动到顶部或向上滚动时显示导航栏
  if (currentScrollY < 100 || currentScrollY < lastScrollY.value) {
    isVisible.value = true
  }
  else {
    isVisible.value = false
  }

  lastScrollY.value = currentScrollY
}

onMounted(() => {
  window.addEventListener('scroll', handleScroll)
  // 初始状态
  isVisible.value = true
})

onUnmounted(() => {
  window.removeEventListener('scroll', handleScroll)
})
</script>

<template>
  <header
    class="h-16 transition-all duration-300 left-0 right-0 top-0 fixed z-[60]"
    :class="{
      'transform-none opacity-100': isVisible,
      'transform-y-[-100%] opacity-0': !isVisible,
    }"
  >
    <nav
      :aria-label="t('nav.primary')"
      class="px-6 border-b border-white/10 bg-black/20 flex h-full w-full items-center justify-between backdrop-blur-lg"
    >
      <!-- 左侧 Logo -->
      <div class="flex items-center">
        <NuxtLink to="/" class="text-2xl text-white font-bold font-serif">
          {{ t('brand.brandShort') }}
        </NuxtLink>
      </div>

      <!-- 右侧导航项 -->
      <div class="flex items-center space-x-3 md:space-x-6">
        <NuxtLink
          v-for="item in items"
          :key="item.to"
          :to="item.to"
          :prefetch="true"
          :aria-label="t(item.nameKey)"
          class="text-white px-4 py-2 rounded-full flex transition-all duration-300 items-center space-x-2 hover:bg-white/10 hover:scale-105"
          active-class="bg-white/10 font-medium"
        >
          <Icon :name="item.icon" class="h-5 w-5" aria-hidden="true" />
          <span class="hidden md:inline">{{ t(item.nameKey) }}</span>
        </NuxtLink>

        <NavLangSwitcher />
      </div>
    </nav>
  </header>
</template>

<style scoped>
/* 自定义滚动条样式 */
::-webkit-scrollbar {
  width: 8px;
}

::-webkit-scrollbar-track {
  background: rgba(0, 0, 0, 0.1);
}

::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.3);
  border-radius: 4px;
}

::-webkit-scrollbar-thumb:hover {
  background: rgba(255, 255, 255, 0.5);
}
</style>
