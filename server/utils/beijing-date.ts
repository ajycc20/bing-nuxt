/**
 * 北京日期工具：站点所有日期键（如 `2026-09-27`）的语义都是「北京日期」。
 *
 * 生产运行在 Vercel，服务器时区为 UTC，不能直接用 `new Date()` 的本地日期
 * 当键用——北京 00:00 换图时，UTC 还停留在前一天 16:00，存在 8 小时错位。
 * 本模块全部以 UTC 毫秒为基准做 +8 小时换算，不依赖运行环境时区。
 */

/** 北京时区相对 UTC 的偏移毫秒数（固定 +8，中国不实行夏令时） */
const BEIJING_OFFSET_MS = 8 * 3_600_000
/** 一天的毫秒数 */
const DAY_MS = 86_400_000

/**
 * 把 Bing 的紧凑时间串（yyyyMMddHHmm，UTC）解析为毫秒时间戳；非法返回 NaN。
 */
export function parseBingFullStart(fullstartdate?: string): number {
  if (!fullstartdate || fullstartdate.length !== 12)
    return Number.NaN
  const y = +fullstartdate.slice(0, 4)
  const mo = +fullstartdate.slice(4, 6)
  const d = +fullstartdate.slice(6, 8)
  const h = +fullstartdate.slice(8, 10)
  const mi = +fullstartdate.slice(10, 12)
  if ([y, mo, d, h, mi].some(Number.isNaN))
    return Number.NaN
  return Date.UTC(y, mo - 1, d, h, mi)
}

/**
 * 把 UTC 毫秒时间戳格式化为北京日期键 `YYYY-MM-DD`。
 */
export function formatBeijingDateKey(utcMs: number): string {
  const beijingMs = utcMs + BEIJING_OFFSET_MS
  const d = new Date(beijingMs)
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day = String(d.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/**
 * 由 Bing 的 fullstartdate（yyyyMMddHHmm，UTC）推导它对应的北京日期键。
 * 例：`202609261600`（UTC 9/26 16:00 = 北京 9/27 00:00）→ `2026-09-27`。
 * 无法解析时返回 null，由调用方决定兜底策略。
 */
export function beijingKeyFromFullStart(fullstartdate?: string): string | null {
  const ms = parseBingFullStart(fullstartdate)
  if (Number.isNaN(ms))
    return null
  return formatBeijingDateKey(ms)
}

/**
 * 获取「当前」的北京日期键（不依赖服务器时区）。
 * 可传入 now 毫秒以便测试。
 */
export function getCurrentBeijingDate(now: number = Date.now()): string {
  return formatBeijingDateKey(now)
}

/**
 * 获取「当前」的北京钟点（0-23，不依赖服务器时区）。
 * 可传入 now 毫秒以便测试。用于判断各市场当日壁纸是否已到换图时刻。
 */
export function getCurrentBeijingHour(now: number = Date.now()): number {
  return new Date(now + BEIJING_OFFSET_MS).getUTCHours()
}

/**
 * 判断图片的 fullstartdate（UTC）是否落在某站点日期键对应的「北京日」窗口内。
 *
 * 站点日期键 D 表示北京日期 D。全球各市场换图时刻各不相同（均约为当地 0 点）：
 * - JP：D-1 15:00 UTC；CN：D-1 16:00 UTC
 * - DE/FR/GB：D-1 22~23:00 UTC；US：D 07:00 UTC
 *
 * 这些时刻都位于北京日窗口 [D-1 12:00, D 12:00) UTC 之内（两侧各留数小时余量），
 * 而相邻日期的图片落在窗口外。用 fullstartdate + 统一窗口匹配，可同时兼容所有
 * 市场，且无需为每个市场硬编码换图时间。
 */
export function isInBeijingDateWindow(fullstartdate: string | undefined, dateKey: string): boolean {
  const dayStart = Date.parse(`${dateKey}T00:00:00Z`)
  if (Number.isNaN(dayStart))
    return false
  const ms = parseBingFullStart(fullstartdate)
  if (Number.isNaN(ms))
    return false
  // 目标窗口：以 D 00:00 UTC 为中心前后各 12 小时，即 [D-1 12:00, D 12:00) UTC。
  // 既兜住最早换图的 JP（D-1 15:00）和最晚的 US（D 07:00），又能排除相邻日：
  // 前一天的 US 在 D-1 07:00、后一天的 JP 在 D 15:00，均落在窗口外。
  const windowStart = dayStart - 12 * 3_600_000
  const windowEnd = dayStart + 12 * 3_600_000
  return ms >= windowStart && ms < windowEnd
}

/**
 * 计算相对某北京日期键偏移 offsetDays 天的北京日期键（offsetDays 为负表示向前）。
 */
export function shiftBeijingDateKey(dateKey: string, offsetDays: number): string | null {
  const dayStart = Date.parse(`${dateKey}T00:00:00Z`)
  if (Number.isNaN(dayStart))
    return null
  const shifted = new Date(dayStart + offsetDays * DAY_MS)
  const y = shifted.getUTCFullYear()
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0')
  const d = String(shifted.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
