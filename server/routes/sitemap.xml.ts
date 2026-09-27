/** 画廊每页条数，与 GalleryBrowser 的 PAGE_SIZE 保持一致 */
const GALLERY_PAGE_SIZE = 24

function urlEntry(loc: string, lastmod?: string): string {
  return [
    '  <url>',
    `    <loc>${loc}</loc>`,
    ...(lastmod ? [`    <lastmod>${lastmod}</lastmod>`] : []),
    '  </url>',
  ].join('\n')
}

/**
 * 站点地图：/sitemap.xml
 *
 * - 单次 ZRANGE 导出全部有数据的日期，列出首页 / 关于 / 随机 / 画廊分页 / 每日详情；
 * - 所有 URL 均指向实际存在的页面，无 404 条目；
 * - defineCachedEventHandler：maxAge 24 小时、过期后 7 天 SWR 兜底。
 */
export default defineCachedEventHandler(async (event) => {
  const dateKeys = await getAllDateKeys()
  const { public: { siteUrl } } = useRuntimeConfig(event)
  const siteOrigin = siteUrl.replace(/\/$/, '') || getRequestURL(event).origin

  const galleryPages = Math.max(1, Math.ceil(dateKeys.length / GALLERY_PAGE_SIZE))
  const newestDate = dateKeys[dateKeys.length - 1]

  const staticUrls = [
    urlEntry(`${siteOrigin}/`, newestDate),
    urlEntry(`${siteOrigin}/about`),
    urlEntry(`${siteOrigin}/random`),
    ...Array.from({ length: galleryPages }, (_, index) =>
      urlEntry(`${siteOrigin}/gallery/${index + 1}`, newestDate)),
  ]

  // 详情页按日期从新到旧列出
  const detailUrls = [...dateKeys].reverse().map(dateKey =>
    urlEntry(`${siteOrigin}/date/${dateKey}`, dateKey))

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...staticUrls,
    ...detailUrls,
    '</urlset>',
  ].join('\n')

  setHeader(event, 'content-type', 'application/xml; charset=utf-8')
  return xml
}, {
  maxAge: 86400,
  staleMaxAge: 604800,
})
