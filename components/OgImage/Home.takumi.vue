<script setup lang="ts">
// 首页通用社交分享图：站名 + 今日最新壁纸主图。
// Takumi 模板：props 由 defineOgImage 传入，仅在构建期渲染，无运行时开销。
defineProps<{
  /** 今日壁纸预览图绝对地址（Bing CDN） */
  imageSrc: string
  /** 今日壁纸版权描述（副标题） */
  copyright: string
}>()
</script>

<template>
  <div class="bg-black flex flex-col h-full w-full" style="width:1200px;height:630px;font-family:'Noto Sans SC',sans-serif">
    <!-- 主图区域：上方约三分之二铺满 -->
    <div class="w-full relative" style="height:420px">
      <img :src="imageSrc" width="1200" height="420">
      <!-- 底部渐变压暗，保证下方文字区过渡自然 -->
      <div class="w-full bottom-0 left-0 absolute" style="height:120px;background:linear-gradient(to bottom, transparent, #000)" />
    </div>

    <!-- 文字区域 -->
    <div class="px-16 flex flex-1 flex-col justify-center" style="background:#000">
      <div class="mb-3 flex gap-4 items-center">
        <div class="text-white font-bold rounded-full bg-blue-600 flex items-center justify-center" style="width:52px;height:52px;font-size:26px">
          B
        </div>
        <span class="text-white font-bold" style="font-size:40px">
          Bing 每日壁纸
        </span>
      </div>
      <p class="text-gray-400 truncate" style="font-size:22px">
        {{ copyright || '每日更新的高清壁纸归档，支持 UHD 原图下载' }}
      </p>
    </div>
  </div>
</template>
