/**
 * robots.txt：开放全站抓取，并声明站点地图位置。
 * 无 KV 命令；随机页本身已输出 noindex，无需在此屏蔽。
 * Sitemap 按规范必须为绝对 URL，域名与 canonical 口径一致。
 */
export default defineEventHandler((event) => {
  const { public: { siteUrl } } = useRuntimeConfig(event)
  const siteOrigin = siteUrl.replace(/\/$/, '') || getRequestURL(event).origin

  setHeader(event, 'content-type', 'text/plain; charset=utf-8')
  return [
    'User-agent: *',
    'Allow: /',
    '',
    `Sitemap: ${siteOrigin}/sitemap.xml`,
  ].join('\n')
})
