<script setup lang="ts">
// 详情页社交分享图：当日主图 + 版权标题 + 中文日期。
// 左右布局：左侧主图占 56%，右侧深色信息区承载日期与标题。
defineProps<{
  /** 当日壁纸预览图绝对地址（Bing CDN） */
  imageSrc: string
  /** 版权标题 */
  title: string
  /** 中文日期，如 2024年3月15日 */
  dateLabel: string
}>()
</script>

<template>
  <div class="bg-black flex h-full w-full" style="width:1200px;height:630px;font-family:'Noto Sans SC',sans-serif">
    <!-- 左侧主图 -->
    <div style="width:672px;height:630px">
      <img :src="imageSrc" width="672" height="630">
    </div>

    <!-- 右侧信息区 -->
    <div class="px-12 py-14 flex flex-1 flex-col justify-between" style="background:linear-gradient(135deg,#0b1220,#000)">
      <!-- 顶部站名 -->
      <div class="flex gap-3 items-center">
        <div class="text-white font-bold rounded-full bg-blue-600 flex items-center justify-center" style="width:40px;height:40px;font-size:20px">
          B
        </div>
        <span class="text-gray-300 font-medium" style="font-size:22px">
          Bing 每日壁纸
        </span>
      </div>

      <!-- 中部日期与标题 -->
      <div class="flex flex-col">
        <p class="text-blue-400 mb-4" style="font-size:26px">
          {{ dateLabel }}
        </p>
        <p class="text-white leading-snug font-bold" style="font-size:34px">
          {{ title }}
        </p>
      </div>

      <!-- 底部提示 -->
      <p class="text-gray-500" style="font-size:20px">
        点击查看高清原图与下载
      </p>
    </div>
  </div>
</template>
