/**
 * 统一的接口错误契约。
 * 抛出的错误由 Nitro 序列化为 { statusCode, statusMessage, data }，
 * 前端可依据 statusCode 做确定性处理。
 */

export const MIN_YEAR = 2020

/** 当前支持查询的最大年份（自然年不超过今年） */
export function getMaxYear(now: Date = new Date()): number {
  return now.getFullYear()
}

/** 校验并解析 year 查询参数：必填，整数，且在 [2020, 当前年] */
export function parseYear(value: unknown, now: Date = new Date()): number {
  const raw = typeof value === 'string' ? value.trim() : ''
  if (!/^\d{4}$/.test(raw)) {
    throw createError({
      statusCode: 400,
      statusMessage: '参数 year 必填，格式为四位年份，例如 2024',
    })
  }
  const year = Number(raw)
  if (year < MIN_YEAR || year > getMaxYear(now)) {
    throw createError({
      statusCode: 400,
      statusMessage: `参数 year 需在 ${MIN_YEAR} 到 ${getMaxYear(now)} 之间`,
    })
  }
  return year
}

/**
 * 校验并解析 month 查询参数：可空（表示整年），传入时须为 01-12。
 * 返回 0 表示整年。
 */
export function parseMonth(value: unknown): number {
  const raw = typeof value === 'string' ? value.trim() : ''
  if (!raw)
    return 0

  if (!/^(?:0?[1-9]|1[0-2])$/.test(raw)) {
    throw createError({
      statusCode: 400,
      statusMessage: '参数 month 格式应为 01 到 12',
    })
  }
  return Number(raw)
}

/** 校验 YYYY-MM-DD 日期串是否合法且在支持范围内 */
export function parseDateKey(value: unknown, now: Date = new Date()): string {
  const raw = typeof value === 'string' ? value.trim() : ''
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw)
  if (!match) {
    throw createError({
      statusCode: 400,
      statusMessage: '参数 day 必填，格式为 YYYY-MM-DD',
    })
  }
  const [, y, m, d] = match
  const year = Number(y)
  const month = Number(m)
  const day = Number(d)

  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    throw createError({
      statusCode: 400,
      statusMessage: '参数 day 不是一个合法日期',
    })
  }
  if (year < MIN_YEAR) {
    throw createError({
      statusCode: 400,
      statusMessage: `仅支持 ${MIN_YEAR} 年之后的日期`,
    })
  }
  const date = new Date(year, month - 1, day)
  if (date.getTime() > now.getTime()) {
    throw createError({
      statusCode: 400,
      statusMessage: '参数 day 不能晚于今天',
    })
  }
  return raw
}

/**
 * 严格判定一个值是否为合法、未晚于今天且不早于支持下限的日期键。
 * 与 parseDateKey 不同，本函数不抛错，供「非法即 404」语义的路由复用。
 */
export function isValidDateKey(value: unknown, now: Date = new Date()): value is string {
  const raw = typeof value === 'string' ? value.trim() : ''
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw)
  if (!match)
    return false

  const [, y, m, d] = match
  const year = Number(y)
  const month = Number(m)
  const day = Number(d)

  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month))
    return false
  if (year < MIN_YEAR)
    return false

  return new Date(year, month - 1, day).getTime() <= now.getTime()
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

/**
 * 严格判定一个值是否为合法、未晚于本月且不早于支持下限的月份键（YYYY-MM）。
 * 供月历接口「非法即 404」语义使用；合法但无数据的月份仅返回空数组。
 *
 * 按 UTC 月末时刻比较：日期键本身没有时区语义，且服务器运行时区不固定，
 * 若用本地月初比较，在月初前后会把当月误判为未来月。
 */
export function isValidMonthKey(value: unknown, now: Date = new Date()): value is string {
  const raw = typeof value === 'string' ? value.trim() : ''
  const match = /^(\d{4})-(\d{2})$/.exec(raw)
  if (!match)
    return false

  const year = Number(match[1])
  const month = Number(match[2])
  if (month < 1 || month > 12)
    return false
  if (year < MIN_YEAR)
    return false

  // 与当前 UTC 年月比较：日期键本身无时区语义，不依赖服务器运行时区
  const currentYear = now.getUTCFullYear()
  const currentMonth = now.getUTCMonth() + 1
  return year < currentYear || (year === currentYear && month <= currentMonth)
}
