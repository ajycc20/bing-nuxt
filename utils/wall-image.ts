import type { ImageInfoFull } from '~/types'

// Bing 缩略图服务支持的标准尺寸档位（实测可用，其余任意尺寸会 404）
interface SizeTier {
  size: string
  width: number
}

const SIZE_TIERS: SizeTier[] = [
  { size: '320x180', width: 320 },
  { size: '640x360', width: 640 },
  { size: '1280x720', width: 1280 },
  { size: '1366x768', width: 1366 },
  { size: '1920x1080', width: 1920 },
]

const FULL_SIZE_FLAG = '1920x1080'

// 由全尺寸 URL 派生指定尺寸 URL：只替换 id 中的尺寸段一次。
// 找不到尺寸标识时返回原 URL 兜底，保证图片始终可显示。
function resizeUrl(fullUrl: string, targetSize: string): string {
  const index = fullUrl.indexOf(FULL_SIZE_FLAG)
  if (index === -1) {
    return fullUrl
  }
  return fullUrl.substring(0, index) + targetSize + fullUrl.substring(index + FULL_SIZE_FLAG.length)
}

// 生成画廊卡片用 srcset（不含 UHD：5MB 体积过大，UHD 留给预览/下载）
export function getGallerySrcSet(image: ImageInfoFull): string {
  return SIZE_TIERS
    .map(tier => `${resizeUrl(image.urlLink, tier.size)} ${tier.width}w`)
    .join(', ')
}

// 画廊网格在不同视口下图片约占宽度：
// <640px 单列满宽；<768px 两列；<1024px 三列；>=1024px 四列
export const GALLERY_SIZES = '(min-width: 1024px) 25vw, (min-width: 768px) 33vw, (min-width: 640px) 50vw, 100vw'

// 预览图：优先 UHD 超分版，UHD 缺失时退回全尺寸
export function getPreviewSrc(image: ImageInfoFull): string {
  return image.UHDUrlLink || image.urlLink
}
