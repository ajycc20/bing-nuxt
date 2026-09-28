// unhead v3 收窄后的 og:type 枚举（v3 修正了 radio_station 拼写并新增 payment.link）
type OgType = 'website' | 'article' | 'book' | 'profile' | 'music.song' | 'music.album' | 'music.playlist' | 'music.radio_station' | 'video.movie' | 'video.episode' | 'video.tv_show' | 'video.other' | 'payment.link'

interface SiteSeoOptions {
  /** 页面标题（不含站名后缀） */
  title?: MaybeRef<string>
  /** 页面描述 */
  description?: MaybeRef<string>
  /** 社交分享图绝对地址 */
  image?: MaybeRef<string>
  /** 对象类型，默认 website */
  type?: MaybeRef<OgType>
  /** 禁止索引（如随机页） */
  noindex?: MaybeRef<boolean>
  /** canonical 路径，默认当前路径；无尾斜杠（根路径除外） */
  path?: MaybeRef<string>
}

/**
 * 全站 SEO 收口：canonical / Open Graph / Twitter Card / robots。
 * 站点名、域名、默认描述在此统一维护，页面只需提供标题、描述、图片。
 *
 * 域名优先取 SITE_URL（Vercel 环境变量固定生产域名），
 * 未配置时回退请求 origin，本地与预览环境也能自洽。
 */
export function useSiteSeo(options: SiteSeoOptions = {}) {
  const route = useRoute()
  const requestUrl = useRequestURL()
  const { public: { siteUrl } } = useRuntimeConfig()
  const { t } = useI18n()

  // 站名与默认描述随当前语言响应式变化
  const siteName = computed(() => t('brand.siteName'))

  const siteOrigin = computed(() =>
    siteUrl.replace(/\/$/, '') || requestUrl.origin)

  const normalizedPath = computed(() => {
    const raw = unref(options.path) ?? route.fullPath
    const path = raw.split('?')[0] || '/'
    return path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path
  })

  const canonical = computed(() => `${siteOrigin.value}${normalizedPath.value}`)
  const fullTitle = computed(() => {
    const title = unref(options.title)
    return title ? `${title} - ${siteName.value}` : siteName.value
  })
  const description = computed(() =>
    unref(options.description)
    || t('site.defaultDescription'))
  // 无图时必须为 undefined（不能传空串）：useSeoMeta 会把空串规范化成
  // content: true 的 og:image 标签，nuxt-og-image 的 afterResolve 钩子
  // 再对其调用字符串的 replaceAll，导致 SSR 500
  const image = computed(() => unref(options.image) || undefined)
  const type = computed(() => unref(options.type) || 'website')

  useSeoMeta({
    title: fullTitle,
    description,
    ogType: type,
    ogSiteName: siteName,
    ogTitle: fullTitle,
    ogDescription: description,
    ogUrl: canonical,
    ogImage: image,
    twitterCard: 'summary_large_image',
    twitterTitle: fullTitle,
    twitterDescription: description,
    twitterImage: image,
    robots: computed(() => (unref(options.noindex) ? 'noindex,nofollow' : 'index,follow')),
  })

  useHead(() => ({
    link: [{ rel: 'canonical', href: canonical.value }],
  }))

  return { canonical, siteOrigin }
}
