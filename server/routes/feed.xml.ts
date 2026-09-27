import type { ImageInfoFull } from '~/types'

/** 订阅源条目数：最近 30 条 */
const FEED_SIZE = 30

/**
 * XML 文本转义，避免版权文案中的特殊字符破坏结构。
 */
function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll('\'', '&apos;')
}

/**
 * 日期键转 RFC-822（RSS 标准）GMT 时间，取当日正午。
 */
function toRssPubDate(dateKey: string): string {
  const date = new Date(`${dateKey}T12:00:00Z`)
  if (Number.isNaN(date.getTime()))
    return new Date(0).toUTCString()
  return date.toUTCString()
}

function buildItemXml(image: ImageInfoFull, siteOrigin: string): string {
  const dateKey = image.imageKey ?? ''
  const link = `${siteOrigin}/date/${dateKey}`
  const title = escapeXml(image.copyright || dateKey)

  return [
    '    <item>',
    `      <title>${title}</title>`,
    `      <link>${link}</link>`,
    `      <guid isPermaLink="true">${link}</guid>`,
    `      <pubDate>${toRssPubDate(dateKey)}</pubDate>`,
    `      <description>${title}</description>`,
    `      <enclosure url="${escapeXml(image.urlLink)}" type="image/jpeg"/>`,
    '    </item>',
  ].join('\n')
}

/**
 * RSS 2.0 订阅源：/feed.xml
 *
 * - 取索引最新 30 条：ZREVRANGE + MGET 固定 2 条 KV 命令；
 * - 链接指向 T4.1 详情页，enclosure 指向 Bing CDN 图片；
 * - defineCachedEventHandler：maxAge 1 小时、过期后 24 小时内 SWR 兜底，
 *   缓存有效期内重复访问不回源、0 条命令。
 */
export default defineCachedEventHandler(async (event) => {
  const images = await getRecentWallImages(FEED_SIZE)
  const siteOrigin = getRequestURL(event).origin

  const feed = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0">',
    '  <channel>',
    '    <title>Bing 每日壁纸</title>',
    `    <link>${siteOrigin}</link>`,
    '    <description>每日更新的 Bing 高清壁纸归档，含 UHD 横版与手机竖版原图下载。</description>',
    '    <language>zh-CN</language>',
    `    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>`,
    ...images.map(image => buildItemXml(image, siteOrigin)),
    '  </channel>',
    '</rss>',
  ].join('\n')

  setHeader(event, 'content-type', 'application/rss+xml; charset=utf-8')
  return feed
}, {
  maxAge: 3600,
  staleMaxAge: 86400,
})
