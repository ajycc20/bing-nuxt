<script setup lang="ts">
definePageMeta({
  layout: 'default',
})

import { ref, computed, onMounted } from 'vue'
import type { ImageInfoFull } from '~/types'

// 状态管理
const selectedYear = ref('')
const selectedMonth = ref('')
const images = ref<ImageInfoFull[]>([])
const loading = ref(false)
const selectedImage = ref<ImageInfoFull | null>(null)

// 生成年份选项（从2020到当前年份）
const currentYear = new Date().getFullYear()
const years = computed(() => {
  const yearList: string[] = []
  for (let year = 2020; year <= currentYear; year++) {
    yearList.push(year.toString())
  }
  return yearList.reverse()
})

// 生成月份选项
const months = [
  { value: '01', label: '1月' },
  { value: '02', label: '2月' },
  { value: '03', label: '3月' },
  { value: '04', label: '4月' },
  { value: '05', label: '5月' },
  { value: '06', label: '6月' },
  { value: '07', label: '7月' },
  { value: '08', label: '8月' },
  { value: '09', label: '9月' },
  { value: '10', label: '10月' },
  { value: '11', label: '11月' },
  { value: '12', label: '12月' },
]

// 加载图片数据
const loadImages = async () => {
  loading.value = true
  try {
    const { data } = await useFetch<ImageInfoFull[]>('/api/gallery', {
      params: {
        year: selectedYear.value,
        month: selectedMonth.value,
      },
    })
    images.value = data.value || []
  } catch (error) {
    console.error('Failed to load images:', error)
  } finally {
    loading.value = false
  }
}

// 处理年份和月份变化
const handleFilterChange = () => {
  loadImages()
}

// 打开图片预览
const openImagePreview = (image: ImageInfoFull) => {
  selectedImage.value = image
}

// 关闭图片预览
const closeImagePreview = () => {
  selectedImage.value = null
}

// 初始加载
onMounted(() => {
  // 默认选择当前年份
  selectedYear.value = currentYear.toString()
  loadImages()
})
</script>

<template>
  <div class="min-h-screen py-16 px-4">
    <div class="max-w-7xl mx-auto">
      <!-- 页面标题 -->
      <h1 class="text-4xl font-serif font-bold mb-8 text-center text-white">壁纸画廊</h1>
      
      <!-- 筛选区域 -->
      <div class="bg-white/10 backdrop-blur-sm rounded-xl p-6 mb-8 border border-white/20">
        <h2 class="text-xl font-serif mb-4 text-white">筛选</h2>
        <div class="flex flex-col sm:flex-row gap-4">
          <!-- 年份选择 -->
          <div class="flex-1">
            <label class="block text-sm text-gray-300 mb-2">年份</label>
            <select
              v-model="selectedYear"
              @change="handleFilterChange"
              class="w-full bg-white/10 border border-white/20 rounded-lg px-4 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">选择年份</option>
              <option v-for="year in years" :key="year" :value="year">{{ year }}年</option>
            </select>
          </div>
          
          <!-- 月份选择 -->
          <div class="flex-1">
            <label class="block text-sm text-gray-300 mb-2">月份</label>
            <select
              v-model="selectedMonth"
              @change="handleFilterChange"
              class="w-full bg-white/10 border border-white/20 rounded-lg px-4 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">选择月份</option>
              <option v-for="month in months" :key="month.value" :value="month.value">{{ month.label }}</option>
            </select>
          </div>
        </div>
      </div>
      
      <!-- 加载状态 -->
      <div v-if="loading" class="flex justify-center items-center py-16">
        <div class="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-white"></div>
      </div>
      
      <!-- 图片网格 -->
      <div v-else class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
        <div
          v-for="(image, index) in images"
          :key="index"
          class="group relative overflow-hidden rounded-xl cursor-pointer transition-all duration-300 hover:shadow-2xl"
          @click="openImagePreview(image)"
        >
          <!-- 图片 -->
          <img
            :src="image.urlLink"
            :alt="image.copyright"
            class="w-full h-64 object-cover transition-transform duration-500 group-hover:scale-110"
          />
          
          <!-- 图片信息 -->
          <div class="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4 text-white">
            <h3 class="font-medium truncate">{{ image.copyright }}</h3>
            <p class="text-sm text-gray-300">{{ image.imageKey }}</p>
          </div>
          
          <!-- 查看按钮 -->
          <div class="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
            <button class="bg-white text-black px-4 py-2 rounded-full font-medium hover:bg-gray-200 transition-colors">
              查看大图
            </button>
          </div>
        </div>
      </div>
      
      <!-- 空状态 -->
      <div v-if="!loading && images.length === 0" class="text-center py-16 text-gray-400">
        <Icon name="image" class="w-16 h-16 mx-auto mb-4" />
        <p class="text-xl">暂无壁纸数据</p>
        <p class="mt-2">请尝试选择不同的年份和月份</p>
      </div>
    </div>
    
    <!-- 图片预览模态框 -->
    <div
      v-if="selectedImage"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90"
      @click="closeImagePreview"
    >
      <div class="relative max-w-4xl max-h-[90vh]" @click.stop>
        <!-- 关闭按钮 -->
        <button
          class="absolute top-4 right-4 bg-white/20 backdrop-blur-sm rounded-full w-10 h-10 flex items-center justify-center text-white hover:bg-white/30 transition-colors z-10"
          @click="closeImagePreview"
        >
          <Icon name="x" class="w-6 h-6" />
        </button>
        
        <!-- 图片 -->
        <img
          :src="selectedImage.urlLink"
          :alt="selectedImage.copyright"
          class="max-w-full max-h-[80vh] object-contain rounded-lg"
        />
        
        <!-- 图片信息 -->
        <div class="mt-4 text-white">
          <h3 class="text-xl font-medium">{{ selectedImage.copyright }}</h3>
          <p class="text-gray-300 mt-1">{{ selectedImage.imageKey }}</p>
          
          <!-- 下载链接 -->
          <a
            :href="selectedImage.urlLink"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-2 mt-4 px-4 py-2 bg-white/20 backdrop-blur-sm rounded-lg hover:bg-white/30 transition-colors"
          >
            <Icon name="download" class="w-5 h-5" />
            下载壁纸
          </a>
        </div>
      </div>
    </div>
  </div>
</template>

