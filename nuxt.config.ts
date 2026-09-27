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

  modules: ['@vueuse/nuxt', '@unocss/nuxt', '@nuxt/icon', '@nuxt/fonts', 'nuxt-og-image'],

  // 中文字体：og 图默认字体 Inter 不含中文字形。
  // Noto Sans SC 在构建环境（Vercel）从 Google Fonts 拉取并缓冲进渲染器；
  // global: true 是 og-image 能读到字体的必要条件；preload: false
  // 避免在普通页面也预加载（仅 og 渲染时需要）。
  fonts: {
    families: [
      { name: 'Noto Sans SC', weights: [400, 700], global: true, preload: false },
    ],
  },

  // nuxt-site-config（nuxt-og-image 依赖）：与 runtimeConfig.public.siteUrl
  // 同一套域名口径，避免双套来源。构建期读 SITE_URL；
  // 部署后可用 NUXT_SITE_URL / NUXT_PUBLIC_SITE_URL 运行时覆盖。
  // 两者都未设置时，og-image 仍可按请求 origin 生成绝对地址。
  site: {
    url: process.env.SITE_URL || '',
    name: 'Bing 每日壁纸',
  },

  ogImage: {
    // 运行时模式：首次请求由函数生成，Nitro ISR / Vercel CDN 长缓存
    enabled: true,
    // 社交分享图标准尺寸 1200x630（模块默认高度 600，需显式对齐模板）
    defaults: {
      width: 1200,
      height: 630,
    },
    security: {
      // 模块渲染前会先抓取 <img> 外链并内联，imageFetchTimeout 默认
      // 仅 3000ms；实测 Bing 1080p 图完整下载约 5s，超时会在 body
      // 传输途中被 abort（返回 0 字节），随后 src 被删除导致主图全黑。
      // 放宽到 10s；仅影响首生成，CDN 命中后零回源。
      imageFetchTimeout: 10000,
    },
  },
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
      // og 分享图：v6 运行时路径为 /_og/d（动态）与 /_og/s（预渲染静态），
      // 首次请求生成，之后 CDN 长缓存，0 回源 KV
      '/_og/**': { isr: 86400 },
      // 随机接口不做 ISR：每次都应给出不同结果，避免缓存命中导致重复
      '/api/random': {
        cache: false,
      },
    },
  },

  compatibilityDate: '2025-02-08',
})
