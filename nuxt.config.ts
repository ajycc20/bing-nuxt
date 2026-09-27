// https://nuxt.com/docs/api/configuration/nuxt-config
import process from 'node:process'

export default defineNuxtConfig({
  modules: ['@vueuse/nuxt', '@unocss/nuxt', '@nuxt/icon'],
  css: ['@unocss/reset/tailwind.css', '~/assets/css/main.css'],

  app: {
    // 全局语言与默认标题：避免 html 缺 lang、页面缺 title 的可访问性问题
    head: {
      htmlAttrs: { lang: 'zh-CN' },
      title: 'Bing 每日壁纸',
    },
  },

  postcss: {
    plugins: {
      autoprefixer: {},
    },
  },

  devtools: {
    // 仅本地开发启用，生产环境关闭以减少注入体积与信息暴露
    enabled: process.env.NODE_ENV === 'development',

    timeline: {
      enabled: process.env.NODE_ENV === 'development',
    },
  },

  // 服务端函数级缓存：在 Vercel 上转为带过期时间的 ISR（SWR 语义）。
  // 用 allowQuery 显式声明参与缓存键的参数，未声明的查询串不产生额外缓存副本。
  nitro: {
    routeRules: {
      // /gallery 统一收口到第 1 页，保证分页地址唯一
      '/gallery': {
        redirect: '/gallery/1',
      },
      '/api/gallery': {
        isr: { expiration: 60, allowQuery: ['year', 'month'] },
      },
      '/api/date': {
        isr: { expiration: 60, allowQuery: ['day'] },
      },
      // 随机接口不做 ISR：每次都应给出不同结果，避免缓存命中导致重复
      '/api/random': {
        cache: false,
      },
    },
  },

  compatibilityDate: '2025-02-08',
})
