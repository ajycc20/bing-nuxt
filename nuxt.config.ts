// https://nuxt.com/docs/api/configuration/nuxt-config
import process from 'node:process'

export default defineNuxtConfig({
  // 生产域名（canonical / sitemap / robots）：
  // 构建期读 SITE_URL；部署后可用 NUXT_PUBLIC_SITE_URL 运行时覆盖而无需重新构建；
  // 两者都未设置时回退请求 origin，本地与预览环境自洽。
  runtimeConfig: {
    public: {
      siteUrl: process.env.SITE_URL || '',
    },
  },

  modules: ['@vueuse/nuxt', '@unocss/nuxt', '@nuxt/icon'],
  css: ['@unocss/reset/tailwind.css', '~/assets/css/main.css'],

  app: {
    // 全局语言与默认标题：避免 html 缺 lang、页面缺 title 的可访问性问题
    head: {
      htmlAttrs: { lang: 'zh-CN' },
      title: 'Bing 每日壁纸',
      // RSS 订阅发现：浏览器 / 阅读器可在任意页面感知到 /feed.xml
      link: [
        { rel: 'alternate', type: 'application/rss+xml', title: 'Bing 每日壁纸', href: '/feed.xml' },
      ],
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
      // 历史详情：数据接口与页面均按日期路径参数化，ISR 一天；
      // CDN 命中时 0 条 KV 命令
      '/api/date/**': { isr: 86400 },
      '/date/**': { isr: 86400 },
      // 月历：每个月份路径独立、单命令聚合，接口与页面均 ISR 一天；
      // /calendar 入口即时 302 到当月，不做缓存
      '/api/calendar/**': { isr: 86400 },
      '/calendar/**': { isr: 86400 },
      // 下载代理只产生 302，按 orientation 区分缓存键，ISR 一天
      '/download/**': { isr: { expiration: 86400, allowQuery: ['orientation'] } },
      // 随机接口不做 ISR：每次都应给出不同结果，避免缓存命中导致重复
      '/api/random': {
        cache: false,
      },
    },
  },

  compatibilityDate: '2025-02-08',
})
