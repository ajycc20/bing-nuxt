import type { ImageInfoBase, ImageInfoFull } from '~/types'
import { BING_DOMAIN } from '~/constants'

/**
 * 由 Bing 返回的标准图地址（形如 ..._1920x1080.jpg）推导 UHD 原图地址。
 * 找不到 1920x1080.jpg 标记时返回空串，表示该图无可用 UHD 地址。
 */
export function getUHDUrlLink(baseImageUrl: string = ''): string {
  const flag = '1920x1080.jpg'
  const flagIndex = baseImageUrl.indexOf(flag)

  if (flagIndex === -1)
    return ''

  return `${BING_DOMAIN}${baseImageUrl.substring(0, flagIndex)}UHD.jpg&qlt=100`
}

/**
 * 由 Bing 返回的标准图地址（形如 ..._1920x1080.jpg）推导竖版（手机壁纸）地址。
 * Bing 的同素材竖图命名规则为 _1080x1920.jpg；找不到标记时返回空串。
 */
export function getPortraitUrlLink(baseImageUrl: string = ''): string {
  const flag = '1920x1080.jpg'
  const flagIndex = baseImageUrl.indexOf(flag)

  if (flagIndex === -1)
    return ''

  return `${BING_DOMAIN}${baseImageUrl.substring(0, flagIndex)}1080x1920.jpg`
}

/**
 * 将 Bing 原始图片信息补全为站点统一使用的完整结构：
 * - `urlLink`：可直接展示的标准图绝对地址
 * - `UHDUrlLink`：UHD 原图地址
 * - `imageKey`：以当日日期作为唯一键
 *
 * 该实现同时被服务端 API（bing.get.ts）与归档脚本（scripts/generate.ts）复用，
 * 保证壁纸 URL 构造逻辑全局只有一份。
 */
export function generateBingFull(imageInfo: ImageInfoBase, currentDate: string): ImageInfoFull {
  return {
    ...imageInfo,
    urlLink: `${BING_DOMAIN}${imageInfo.url}`,
    UHDUrlLink: getUHDUrlLink(imageInfo.url),
    imageKey: currentDate,
  }
}
