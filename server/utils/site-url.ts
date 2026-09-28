import type { H3Event } from 'h3'

/**
 * 解析站点对外的绝对来源（origin），如 https://bing.ajycc20.top。
 *
 * 为什么需要它：在 Vercel / Cloudflare 等托管的函数内，`getRequestURL(event)`
 * 反映的是「平台反向代理 → 函数」这一跳，host 常为 localhost、协议为 http，
 * 直接取 origin 会让 feed / sitemap / robots 写出 http://localhost。
 *
 * 解析优先级：
 * 1. 运行时配置 NUXT_PUBLIC_SITE_URL（构建期可用 SITE_URL 注入），最确定；
 * 2. 转发头 x-forwarded-host / host + x-forwarded-proto，还原外部真实域名，
 *    这样即便漏配环境变量也能自洽；
 * 3. 最后回退 getRequestURL().origin，覆盖本地开发与预览环境。
 */
export function getSiteOrigin(event: H3Event): string {
  const { public: { siteUrl } } = useRuntimeConfig(event)
  const configured = siteUrl.trim().replace(/\/+$/, '')
  if (configured)
    return configured

  const forwardedHost = getHeader(event, 'x-forwarded-host')?.split(',')[0]?.trim()
  const host = forwardedHost || getHeader(event, 'host')?.trim()
  if (host) {
    const forwardedProto = getHeader(event, 'x-forwarded-proto')?.split(',')[0]?.trim()
    // 存在转发头说明经过了外部代理；无 proto 头时按 https 处理更安全
    const proto = forwardedProto || 'https'
    return `${proto}://${host}`
  }

  return getRequestURL(event).origin
}
