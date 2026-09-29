export const BING_API = 'https://cn.bing.com/HPImageArchive.aspx?format=js&idx=0&n=1&mkt=zh-CN'
export const BING_DOMAIN = 'https://cn.bing.com'
export const REGEX_FORMAT
/* #__PURE__ */ = /\[([^\]]+)\]|Y{1,4}|M{1,4}|D{1,2}|d{1,4}|H{1,2}|h{1,2}|a{1,2}|A{1,2}|m{1,2}|s{1,2}|Z{1,2}|SSS/g
export const START_DATE = '2020-03-15'

/**
 * 多地区支持的市场（第一批：6 个主流市场）。
 *
 * - code：站点内部使用的市场标识，也是数据键 / 查询参数的值
 * - mkt：Bing HPImageArchive 的 mkt 参数
 * - domain：该市场回源所用的 Bing 域名
 * - name / nameEn：中 / 英文界面展示名
 * - switchHourBeijing：该市场「北京日期 D」壁纸的换图时刻（北京钟点，0-23）
 *
 * CN（中国）为默认市场，沿用既有「日期单键」数据，不在此重复采集；
 * 其余 5 个市场存于「日期+市场」叠加键中。
 */
export interface MarketConfig {
  code: string
  mkt: string
  domain: string
  name: string
  nameEn: string
  switchHourBeijing: number
}

export const MARKETS: MarketConfig[] = [
  // US 最晚：当地 0 点换图对应北京 15 点
  { code: 'US', mkt: 'en-US', domain: 'https://www.bing.com', name: '美国', nameEn: 'United States', switchHourBeijing: 15 },
  // GB 换图对应北京 7 点（UTC 23:00）
  { code: 'GB', mkt: 'en-GB', domain: 'https://www.bing.com', name: '英国', nameEn: 'United Kingdom', switchHourBeijing: 7 },
  // JP 最早：北京 D-1 23 点（UTC D-1 15 点）就换北京日 D 的图，
  // 因此对「北京日 D 的审计」而言，JP 从 D 的 0 点起即应就绪，记为 0
  { code: 'JP', mkt: 'ja-JP', domain: 'https://www.bing.com', name: '日本', nameEn: 'Japan', switchHourBeijing: 0 },
  // DE/FR 中欧时间换图对应北京 6 点（UTC 22:00）
  { code: 'DE', mkt: 'de-DE', domain: 'https://www.bing.com', name: '德国', nameEn: 'Germany', switchHourBeijing: 6 },
  { code: 'FR', mkt: 'fr-FR', domain: 'https://www.bing.com', name: '法国', nameEn: 'France', switchHourBeijing: 6 },
]

/** 默认市场代码（中国），数据走既有日期单键；北京 0 点换图 */
export const DEFAULT_MARKET = 'CN'
export const CN_SWITCH_HOUR_BEIJING = 0

/** 市场代码 -> 配置（仅含需额外采集的市场） */
export const MARKET_MAP: Record<string, MarketConfig> = Object.fromEntries(
  MARKETS.map(m => [m.code, m]),
)
