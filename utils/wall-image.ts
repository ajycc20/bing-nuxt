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

// KV 中部分历史数据的图片 URL 被错误地存成了 HTML 实体转义形式
// （"&" 被存为 "&amp;"），浏览器会把 "&amp;" 当作普通字符请求，
// 导致 Bing 返回占位图/异常。这里在使用前统一解码回标准 URL。
function decodeHtmlEntities(url: string): string {
  return url.replace(/&amp;/g, '&')
}

// 由全尺寸 URL 派生指定尺寸 URL：只替换 id 中的尺寸段一次。
// 找不到尺寸标识时返回原 URL 兜底，保证图片始终可显示。
function resizeUrl(fullUrl: string, targetSize: string): string {
  const clean = decodeHtmlEntities(fullUrl)
  const index = clean.indexOf(FULL_SIZE_FLAG)
  if (index === -1) {
    return clean
  }
  return clean.substring(0, index) + targetSize + clean.substring(index + FULL_SIZE_FLAG.length)
}

/**
 * 由全尺寸 URL 派生指定尺寸的缩略图 URL（公开入口）。
 * 供首页横滑卡片等只需要单一缩略尺寸的场景使用。
 */
export function getResizedImageUrl(image: ImageInfoFull, targetSize = '640x360'): string {
  return resizeUrl(image.urlLink, targetSize)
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
  return decodeHtmlEntities(image.UHDUrlLink || image.urlLink)
}

// 社交分享图配图：固定用 1920x1080 全尺寸（约 200-500KB）。
// UHD 原图可达 5MB，og 渲染器服务端拉取大图既慢又可能触发尺寸上限，
// 分享场景 1200px 宽的画布用 1080p 源图已足够清晰。
export function getOgImageSrc(image: ImageInfoFull): string {
  return decodeHtmlEntities(image.urlLink)
}

/**
 * 运行时判断一个值是否为非空字符串。
 * KV 中可能存在历史脏数据或缺字段，TS 类型无法在运行时保证结构，需显式校验。
 */
function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

/**
 * 校验并归一化一条壁纸数据。
 *
 * - `urlLink` 是图片能否展示的唯一硬指标，缺失或非字符串即判定为无效数据，返回 null；
 * - 其余展示字段缺失时补空串兜底，避免模板读取到 undefined。
 *
 * 客户端与 SSR 均可使用（不依赖任何浏览器/服务端专有 API）。
 */
export function normalizeWallImage(input: unknown): ImageInfoFull | null {
  if (typeof input !== 'object' || input === null) {
    return null
  }
  const raw = input as Record<string, unknown>
  if (!isNonEmptyString(raw.urlLink)) {
    return null
  }

  const str = (value: unknown): string => (isNonEmptyString(value) ? value : '')

  return {
    ...(raw as Partial<ImageInfoFull>),
    urlLink: raw.urlLink,
    UHDUrlLink: str(raw.UHDUrlLink),
    copyright: str(raw.copyright),
    title: str(raw.title),
    imageKey: str(raw.imageKey),
  } as ImageInfoFull
}
