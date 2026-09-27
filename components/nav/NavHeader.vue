<script setup lang="ts">
import type { NavigationItem } from '~/config/navigation'
import { ref, onMounted, onUnmounted } from 'vue'

defineProps<{
  items: NavigationItem[]
}>()

const isVisible = ref(false)
const lastScrollY = ref(0)

// 处理滚动事件
function handleScroll() {
  const currentScrollY = window.scrollY
  
  // 当滚动到顶部或向上滚动时显示导航栏
  if (currentScrollY < 100 || currentScrollY < lastScrollY.value) {
    isVisible.value = true
  } else {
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
    class="fixed left-0 right-0 top-0 z-[60] h-16 transition-all duration-300"
    :class="{
      'transform-none opacity-100': isVisible,
      'transform-y-[-100%] opacity-0': !isVisible,
    }"
  >
    <nav
      aria-label="主导航"
      class="w-full h-full flex items-center justify-between px-6 backdrop-blur-lg bg-black/20 border-b border-white/10"
    >
      <!-- 左侧 Logo -->
      <div class="flex items-center">
        <NuxtLink to="/" class="text-2xl font-serif font-bold text-white">
          Bing 壁纸
        </NuxtLink>
      </div>
      
      <!-- 右侧导航项 -->
      <div class="flex items-center space-x-6">
        <NuxtLink
          v-for="item in items"
          :key="item.to"
          :to="item.to"
          :prefetch="true"
          :aria-label="item.name"
          class="flex items-center space-x-2 px-4 py-2 rounded-full text-white transition-all duration-300 hover:bg-white/10 hover:scale-105"
          active-class="bg-white/10 font-medium"
        >
          <Icon :name="item.icon" class="w-5 h-5" aria-hidden="true" />
          <span class="hidden md:inline">{{ item.name }}</span>
        </NuxtLink>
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
