export interface ImageInfoBase {
  startdate: string
  fullstartdate: string
  enddate: string
  url: string
  urlbase: string
  copyright: string
  copyrightlink: string
  title: string
  quiz: string
  wp: boolean
  hsh: string
  drk: number
  top: number
  bot: number
  hs: Array<unknown>
}

/**
 * @param loading 正在加载...
 * @param previous 上一个图像
 * @param next 下一个图像
 * @param walle 此图片不能下载用作壁纸
 * @param walls 下载今日美图。仅限用作桌面壁纸。
 */
export interface ImageInfoTips {
  loading: string
  previous: string
  next: string
  walle: string
  walls: string
}

export interface ImageInfo {
  images: Array<ImageInfoBase>
  tooltips: ImageInfoTips
}

interface CustomImageInfo {
  urlLink: string
  UHDUrlLink: string
  imageKey?: string
}

export type ImageInfoFull = ImageInfoBase & CustomImageInfo

/** 历史详情接口 /date/[date] 的响应：壁纸本体 + 索引中实际有数据的相邻日期 */
export interface DateDetailResponse {
  image: ImageInfoFull
  prevDateKey: string | null
  nextDateKey: string | null
  /** 当前响应所用市场代码（CN/US/GB/JP/DE/FR） */
  market: string
  /** 该日期实际有数据的市场代码列表，供前端渲染地区切换器 */
  availableMarkets: string[]
}

/** 关于页统计接口 /api/about-stats 的响应：由日期清单实时计算 */
export interface AboutStats {
  /** 归档壁纸总数 */
  count: number
  /** 最早日期键 YYYY-MM-DD */
  startDate: string
  /** 最新日期键 YYYY-MM-DD */
  endDate: string
  /** 完整年跨度（按日历年差向下取整） */
  years: number
}

export interface ObjType {
  [key: string]: any
}

export interface TodayAndYesterdayDateParams<T> {
  date: Date
  currentDate: T
  previousDate: T
}
