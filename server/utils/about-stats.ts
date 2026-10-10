/**
 * 关于页统计：由日期键清单计算真实指标（纯函数，无运行时依赖，便于单测）
 *
 * 与 /api/about-stats 的 IO（读 server assets、缓存、响应头）分离，
 * 保证统计口径只有一处实现，单元测试可直接覆盖边界情况。
 */
import type { AboutStats } from '~/types'

/**
 * 根据日期键（YYYY-MM-DD）清单计算壁纸总数、起止日期与年跨度。
 * @param dateKeys 日期键数组，允许乱序，内部不修改原数组
 */
export function computeAboutStats(dateKeys: string[]): AboutStats {
  const count = dateKeys.length
  if (count === 0) {
    return {
      count: 0,
      startDate: '',
      endDate: '',
      years: 0,
    }
  }

  const sorted = [...dateKeys].sort()
  const startDate = sorted[0] ?? ''
  const endDate = sorted[sorted.length - 1] ?? ''

  // 年跨度按完整日历年差向下取整（2020-03 至 2026-10 → 6 整年余，页面展示 6+）
  const startYear = Number(startDate.slice(0, 4))
  const endYear = Number(endDate.slice(0, 4))
  const startMonthDay = Number(startDate.slice(5, 7) + startDate.slice(8, 10))
  const endMonthDay = Number(endDate.slice(5, 7) + endDate.slice(8, 10))
  let years = endYear - startYear
  if (endMonthDay < startMonthDay)
    years -= 1

  return {
    count,
    startDate,
    endDate,
    years,
  }
}
