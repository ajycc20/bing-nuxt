import { REGEX_FORMAT } from '~/constants'
import type { TodayAndYesterdayDateParams } from '~/types'

/**
 * @param {Date} date
 * @param {string} formatStr
 */
export function formatDate(date: Date, formatStr = 'YYYY-MM-DD'): string {
  const years = date.getFullYear()
  const month = date.getMonth()
  const days = date.getDate()
  const matches: Record<string, () => string | number> = {
    YYYY: () => years,
    MM: () => `${month + 1}`.padStart(2, '0'),
    DD: () => `${days}`.padStart(2, '0'),
  }

  return formatStr.replace(REGEX_FORMAT, (match, $1) => $1 || matches[match]?.() || match)
}

/**
 * @param {string} startDate YYYY-MM-DD
 * @param {string} endDate YYYY-MM-DD
 */
export function getRandomDate(startDate: string, endDate: string): string {
  const start = new Date(startDate).getTime()
  const end = new Date(endDate).getTime()
  const random = Math.random()
  return formatDate(new Date(start + random * (end - start)))
}

/**
 * @param {string} startDate YYYY-MM-DD
 * @param {string} endDate YYYY-MM-DD
 * @param {number} count
 */
export function getRandomCountDates(startDate: string, endDate: string, count: number): string[] {
  const dates = []
  for (let i = 0; i < count; i++)
    dates.push(getRandomDate(startDate, endDate))

  return dates
}

/**
 * @param {string} formatStr like YYYY-MM-DD
 */
export function getTodayAndYesterdayDate(formatStr = 'YYYY-MM-DD', dateNow?: Date): TodayAndYesterdayDateParams<string> {
  const date = dateNow ?? new Date()
  const currentDate = formatDate(date, formatStr)
  const previousDate = formatDate(new Date(date.getTime() - 24 * 3600 * 1000), formatStr)

  return {
    date,
    currentDate,
    previousDate,
  }
}
