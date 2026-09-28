import type { ImageInfoBase, ImageInfoFull } from '~/types'
import { BING_DOMAIN } from '~/constants'

/**
 * 由 Bing 返回的标准图地址（形如 ..._1920x1080.jpg）推导 UHD 原图地址。
 * 找不到 1920x1080.jpg 标记时返回空串，表示该图无可用 UHD 地址。
 *
 * @param baseImageUrl Bing 返回的标准图地址
 * @param domain 该市场图片所在的 Bing 域名（CN 走 cn.bing.com，海外走 www.bing.com）
 */
export function getUHDUrlLink(baseImageUrl: string = '', domain: string = BING_DOMAIN): string {
  const flag = '1920x1080.jpg'
  const flagIndex = baseImageUrl.indexOf(flag)

  if (flagIndex === -1)
    return ''

  return `${domain}${baseImageUrl.substring(0, flagIndex)}UHD.jpg&qlt=100`
}

/**
 * 由 Bing 返回的标准图地址（形如 ..._1920x1080.jpg）推导竖版（手机壁纸）地址。
 * Bing 的同素材竖图命名规则为 _1080x1920.jpg；找不到标记时返回空串。
 */
export function getPortraitUrlLink(baseImageUrl: string = '', domain: string = BING_DOMAIN): string {
  const flag = '1920x1080.jpg'
  const flagIndex = baseImageUrl.indexOf(flag)

  if (flagIndex === -1)
    return ''

  return `${domain}${baseImageUrl.substring(0, flagIndex)}1080x1920.jpg`
}

/**
 * 将 Bing 原始图片信息补全为站点统一使用的完整结构：
 * - `urlLink`：可直接展示的标准图绝对地址
 * - `UHDUrlLink`：UHD 原图地址
 * - `imageKey`：以当日日期作为唯一键
 *
 * 该实现同时被服务端 API（bing.get.ts）与归档脚本（scripts/generate.ts）复用，
 * 保证壁纸 URL 构造逻辑全局只有一份。
 *
 * @param imageInfo Bing 原始图片信息
 * @param currentDate 当前日期，作为图片唯一键
 * @param domain 该市场图片所在的 Bing 域名；不传时按默认 CN（cn.bing.com）
 */
export function generateBingFull(
  imageInfo: ImageInfoBase,
  currentDate: string,
  domain: string = BING_DOMAIN,
): ImageInfoFull {
  return {
    ...imageInfo,
    urlLink: `${domain}${imageInfo.url}`,
    UHDUrlLink: getUHDUrlLink(imageInfo.url, domain),
    imageKey: currentDate,
  }
}
