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

  modules: [
    '@vueuse/nuxt',
    '@unocss/nuxt',
    '@nuxt/icon',
    '@nuxt/fonts',
    'nuxt-og-image',
    '@vite-pwa/nuxt',
    '@nuxtjs/i18n',
  ],

  // 界面国际化：中英双语，URL 不区分语言前缀（no_prefix）。
  // 默认且 SSR 恒出简体中文：no_prefix 与页面 ISR/预渲染共存时，CDN 只按
  // 路径缓存一份 HTML，无法按 Cookie / Accept-Language 区分，故浏览器语言
  // 检测放到客户端挂载后进行（见 plugins/i18n-browser-detect.client.ts），
  // 英文用户首屏会短暂显示中文、随后就地切换，语言选择写入 Cookie 持久化。
  // v10 起语言消息默认由 Nitro 运行时端点 /_i18n/** 按需提供（不再打进
  // 客户端 chunk），缓存策略见下方 routeRules 与 workbox 配置。
  i18n: {
    strategy: 'no_prefix',
    defaultLocale: 'zh-CN',
    langDir: 'locales',
    locales: [
      { code: 'zh-CN', language: 'zh-CN', file: 'zh-CN.json', name: '简体中文' },
      { code: 'en', language: 'en-US', file: 'en.json', name: 'English' },
    ],
    // 关闭模块自带的浏览器检测（含服务端 Accept-Language 分流），
    // 改由客户端插件统一处理，保证 SSR/ISR 输出确定、不产生缓存分化
    detectBrowserLanguage: false,
  },

  // PWA：可安装、离线可浏览已缓存内容、发布后自动更新。
  // registerType autoUpdate 会让新 SW 立即 skipWaiting + clientsClaim，
  // 用户下次交互即用上新版本，无需手动点“刷新”。
  pwa: {
    registerType: 'autoUpdate',
    manifest: {
      id: '/',
      name: 'Bing 每日壁纸',
      short_name: 'Bing 壁纸',
      description: '每日更新的 Bing 高清壁纸，支持在线浏览、历史归档、月历检索与高清下载。',
      lang: 'zh-CN',
      dir: 'ltr',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      // 启动屏与 maskable 图标同为蓝底白 B，避免开屏闪烁；
      // theme_color 决定 Android 状态栏与窗口配色
      theme_color: '#2563EB',
      background_color: '#2563EB',
      icons: [
        { src: '/pwa-64x64.png', sizes: '64x64', type: 'image/png' },
        { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
        { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
        { src: '/maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    workbox: {
      // 清理旧版本残留的缓存命名空间，避免历史缓存占空间
      cleanupOutdatedCaches: true,
      // 预缓存范围：只收核心构建产物（脚本/样式）与站点小图标。
      // 刻意不收字体：@nuxt/fonts 产出的 _fonts/ 子集达 4.7MB、og-image
      // 专用的 _og-static-fonts/ 达 3.4MB，前者按需运行时缓存即可，后者
      // 仅供服务端渲染 og 图、浏览器完全用不到。
      globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
      globIgnores: ['_fonts/**', '_og-static-fonts/**', 'sw.js', 'workbox-*.js'],
      // 本站是 SSR（非纯客户端 SPA），不存在可兜底全部路由的固定 index.html，
      // 显式关闭默认 navigateFallback，导航改由下方 NetworkFirst 规则处理。
      navigateFallback: undefined,
      runtimeCaching: [
        // 随机接口必须每次回源、绝不进缓存：否则“换一张”会反复命中同一图。
        // NetworkOnly 同时保证在线正常、离线时该功能明确失效而非给旧数据。
        {
          urlPattern: /\/api\/random/,
          handler: 'NetworkOnly',
        },
        // 页面字体子集（@nuxt/fonts 的 /_fonts/*.woff2）：文件名带 hash、
        // 内容不变，命中即用，只缓存页面实际加载过的字体，避免全量预装。
        {
          urlPattern: /\/_fonts\//,
          handler: 'CacheFirst',
          options: {
            cacheName: 'fonts',
            cacheableResponse: { statuses: [0, 200] },
            expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 },
          },
        },
        // 其余数据接口（gallery/date/calendar）：在线始终后台刷新，
        // 离线时可读上次缓存，支撑断网浏览历史详情与归档。
        {
          urlPattern: /\/api\/(?!random)/,
          handler: 'StaleWhileRevalidate',
          options: {
            cacheName: 'api-cache',
            cacheableResponse: { statuses: [0, 200] },
            expiration: { maxEntries: 60, maxAgeSeconds: 86400 },
          },
        },
        // 带内容 hash 的构建产物不可变，命中即用；长缓存安全
        {
          urlPattern: /\/_nuxt\//,
          handler: 'CacheFirst',
          options: {
            cacheName: 'nuxt-assets',
            cacheableResponse: { statuses: [0, 200] },
            expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 365 },
          },
        },
        // i18n 语言消息端点（/_i18n/:hash/:locale/messages.json）：路径带
        // 构建 hash、内容不可变，CacheFirst 后离线也能切换已访问过的语言
        {
          urlPattern: /\/_i18n\//,
          handler: 'CacheFirst',
          options: {
            cacheName: 'i18n-messages',
            cacheableResponse: { statuses: [0, 200] },
            expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
          },
        },
        // Bing 壁纸缩略图（跨域 *.bing.com/th）：同一 id 的图片内容不变，
        // CacheFirst 最省流量。跨域响应为 opaque（status 0），需显式允许；
        // 配额紧张时优先清此缓存（purgeOnQuotaError）。
        {
          urlPattern: ({ url, request }) =>
            request.destination === 'image' && url.hostname.endsWith('bing.com'),
          handler: 'CacheFirst',
          options: {
            cacheName: 'bing-images',
            cacheableResponse: { statuses: [0, 200] },
            expiration: {
              maxEntries: 100,
              maxAgeSeconds: 60 * 60 * 24 * 30,
              purgeOnQuotaError: true,
            },
          },
        },
        // 页面导航：在线优先拿最新 SSR HTML，网络异常/离线时退回已缓存页面
        {
          urlPattern: ({ request }) => request.mode === 'navigate',
          handler: 'NetworkFirst',
          options: {
            cacheName: 'pages',
            networkTimeoutSeconds: 3,
            cacheableResponse: { statuses: [0, 200] },
            expiration: { maxEntries: 20, maxAgeSeconds: 86400 },
          },
        },
      ],
    },
    // 开发模式默认不启用 SW，避免 Service Worker 缓存干扰日常 HMR；
    // 如需在 dev 下调试离线，可临时设 PWA_DEV_ENABLED=1 开启。
    devOptions: {
      enabled: process.env.PWA_DEV_ENABLED === '1',
      type: 'module',
    },
  },

  // 中文字体：og 图默认字体 Inter 不含中文字形，OG 模板需要它渲染中文。
  // 完整 TTF 直接随仓库放在 public/fonts/，provider: 'local' 使构建零网络
  // 依赖（曾踩坑：Vercel 构建期拉 Google Fonts 静默失败、Bunny 的 woff
  // 切片是 "NO GLYPH" 占位，都导致线上 OG 出豆腐块）。
  // global 对本地整字 TTF 只产生 2 条极简 @font-face，与 Google 202 条
  // CJK 切片声明（+200KB）完全不同；页面 UI 不引用该 family，浏览器不会
  // 下载 10MB TTF，仅 OG 服务端渲染时读取。
  fonts: {
    // 本站 UI 使用系统字体栈、OG 图使用下方 local 中文字体，
    // 关闭默认的 google / googleicons 在线提供程序，避免启动与构建期
    // 访问 fonts.google.com 超时拖慢编译（曾观察到 dev 启动多耗 44s）。
    providers: {
      google: false,
      googleicons: false,
    },
    families: [
      { name: 'Noto Sans SC', provider: 'local', weight: 400, src: '/fonts/NotoSansSC-400.ttf', global: true },
      { name: 'Noto Sans SC', provider: 'local', weight: 700, src: '/fonts/NotoSansSC-700.ttf', global: true },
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
    // 中文字体改由上方 fonts 块的 local provider（仓库内置 TTF）提供，
    // 不再使用 fontSubsets 让 fontless 构建期联网下载（Vercel 构建期
    // 访问 Google Fonts 会静默失败，导致线上 OG 出豆腐块）。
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
    head: {
      // SSR/ISR 恒出默认 zh-CN，首屏 HTML 先带 lang="zh-CN"；
      // 客户端语言检测插件挂载后会按实际语言响应式更新该属性
      htmlAttrs: { lang: 'zh-CN' },
      meta: [
        // 浏览器地址栏 / 窗口主题色（Chrome Android 等）
        { name: 'theme-color', content: '#2563EB' },
        // iOS Safari“添加到主屏幕”后以独立 App 形态运行（无浏览器外壳）
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'mobile-web-app-capable', content: 'yes' },
        // 状态栏样式：default 不与深色底冲突；主屏幕图标下的名称
        { name: 'apple-mobile-web-app-status-bar-style', content: 'default' },
        { name: 'apple-mobile-web-app-title', content: 'Bing 壁纸' },
      ],
      link: [
        // RSS 订阅发现：浏览器 / 阅读器可在任意页面感知到 /feed.xml
        { rel: 'alternate', type: 'application/rss+xml', title: 'Bing 每日壁纸', href: '/feed.xml' },
        // 站点图标：矢量 SVG 给现代浏览器，ICO 给旧环境，iOS 主屏幕单独用 PNG
        { rel: 'icon', href: '/favicon.ico', sizes: 'any' },
        { rel: 'icon', href: '/logo.svg', type: 'image/svg+xml' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon-180x180.png' },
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
    // 注册构建期生成的关于页统计清单目录（server/data）为 Nitro server asset，
    // 运行时通过 useStorage('assets:data') 读取。未显式注册时该目录不会随
    // serverless 函数打包（Vercel 运行时也无法枚举 public 目录）。
    serverAssets: [
      {
        baseName: 'data',
        // 相对于 Nitro srcDir（即项目 server/ 目录）解析，故只写 data
        dir: 'data',
      },
    ],
    routeRules: {
      // /gallery 统一收口到第 1 页，保证分页地址唯一
      '/gallery': {
        redirect: '/gallery/1',
      },
      // Vercel ISR + allowQuery 只决定哪些查询参数参与缓存键，并不能让查询串
      // 到达函数；回源重新生成时平台默认剥离查询串，必须显式 passQuery 才会把
      // 原始查询串透传给被调用函数（allowQuery 过滤仍生效）。
      '/api/gallery': {
        isr: { expiration: 60, allowQuery: ['year', 'month'], passQuery: true },
      },
      // 历史详情：数据接口与页面均按日期路径参数化，ISR 一天；
      // market 查询参与缓存键（CN 默认视图与海外市场分开存），CDN 命中时 0 条 KV 命令；
      // passQuery 保证回源时 handler 能读到 market，否则各市场缓存副本都会被错误写成 CN
      '/api/date/**': { isr: { expiration: 86400, allowQuery: ['market'], passQuery: true } },
      '/date/**': { isr: { expiration: 86400, allowQuery: ['market'], passQuery: true } },
      // 月历：每个月份路径独立、单命令聚合，接口与页面均 ISR 一天；
      // /calendar 入口即时 302 到当月，不做缓存
      '/api/calendar/**': { isr: 86400 },
      '/calendar/**': { isr: 86400 },
      // 下载代理只产生 302，按 orientation / market 区分缓存键，ISR 一天；
      // passQuery 保证回源时能读到 orientation / market，否则 302 恒指向 CN 默认竖图
      '/download/**': { isr: { expiration: 86400, allowQuery: ['orientation', 'market'], passQuery: true } },
      // 多市场采集端点：每次都要实际执行采集逻辑，绝不缓存
      '/api/markets/**': {
        cache: false,
      },
      // 每日审计端点：每次都要实际巡检并自愈，绝不缓存
      '/api/audit/**': {
        cache: false,
      },
      // og 分享图：v6 运行时路径为 /_og/d（动态）与 /_og/s（预渲染静态），
      // 首次请求生成，之后 CDN 长缓存，0 回源 KV
      '/_og/**': { isr: 86400 },
      // i18n v10 语言消息运行时端点：路径中的 :hash 段随构建内容变化，
      // 天然不可变，可安全长缓存一年，语言切换 0 回源、无函数冷启动
      '/_i18n/**': {
        headers: { 'cache-control': 'public, max-age=31536000, immutable' },
      },
      // 随机接口不做 ISR：每次都应给出不同结果，避免缓存命中导致重复
      '/api/random': {
        cache: false,
      },
      // PWA 更新链路必须“每次校验”：sw.js 与 manifest 若被 CDN/浏览器
      // 长缓存，新版本 SW 无法触发、自动更新会失效。强制协商缓存。
      '/sw.js': {
        headers: { 'Cache-Control': 'public, max-age=0, must-revalidate' },
      },
      '/manifest.webmanifest': {
        headers: { 'Cache-Control': 'public, max-age=0, must-revalidate' },
      },
      // workbox-<hash>.js 的 immutable 头无法写在 routeRules：其 key 用
      // radix3 按路径段匹配，不能表达“根目录下 workbox- 前缀文件”，
      // '/workbox-*.js' 与 '/workbox-**' 实测均不命中。改用 nitro.vercel
      // 的 Vercel 正则路由实现（见下方 vercel.config.routes）。
    },
    // Vercel 构建输出（Build Output API）附加路由，会与 Nitro 自动生成的
    // .vercel/output/config.json 合并。workbox-<hash>.js 由 PWA 插件产出在
    // 站点根目录、文件名带内容 hash，可安全长缓存（新版本 SW 会引用新 hash
    // 地址）。用 Vercel PCRE 正则精确匹配并加 immutable 头；continue:true
    // 表示加完头后继续交给后续 filesystem 处理返回该文件。
    vercel: {
      config: {
        // ISR 按需失效令牌：写入各 prerender-config.json 后，对任意 ISR 路径
        // 带请求头 `x-prerender-revalidate: <token>` 发起 GET/HEAD，即可绕过
        // 并重新生成该路径缓存，用于采集到新数据后主动刷新，避免被动等待
        // SWR 过期（此前曾出现旧缓存持续服务错误市场数据 / 已修复的 404）。
        // 令牌只从部署环境读取，不设硬编码兜底，避免公开仓库泄露后可被滥用。
        ...(process.env.ISR_BYPASS_TOKEN
          ? { bypassToken: process.env.ISR_BYPASS_TOKEN }
          : {}),
        routes: [
          {
            src: '^/workbox-[^/]+\\.js$',
            headers: { 'cache-control': 'public, max-age=31536000, immutable' },
            continue: true,
          },
        ],
      },
    },
  },

  compatibilityDate: '2025-02-08',
})
