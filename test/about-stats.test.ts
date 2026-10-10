import { describe, expect, it } from 'vitest'
import { computeAboutStats } from '~/server/utils/about-stats'

/**
 * about-stats 纯统计函数单测：固定总数、起止日期与年跨度口径。
 */
describe('computeAboutStats - 边界情况', () => {
  it('空数组返回全空统计', () => {
    expect(computeAboutStats([])).toEqual({
      count: 0,
      startDate: '',
      endDate: '',
      years: 0,
    })
  })

  it('单个日期：起止相同，年跨度为 0', () => {
    expect(computeAboutStats(['2023-06-15'])).toEqual({
      count: 1,
      startDate: '2023-06-15',
      endDate: '2023-06-15',
      years: 0,
    })
  })
})

describe('computeAboutStats - 起止与排序', () => {
  it('乱序输入内部排序，不修改原数组', () => {
    const input = ['2022-09-01', '2020-03-15', '2026-10-10']
    const snapshot = [...input]
    const stats = computeAboutStats(input)
    expect(stats.startDate).toBe('2020-03-15')
    expect(stats.endDate).toBe('2026-10-10')
    expect(stats.count).toBe(3)
    expect(input).toEqual(snapshot)
  })

  it('count 为清单长度（含重复键也按条目计数）', () => {
    expect(computeAboutStats(['2021-01-01', '2021-01-01']).count).toBe(2)
  })
})

describe('computeAboutStats - 年跨度', () => {
  it('月日到达或超过起始日：整年差', () => {
    // 2020-03-15 → 2026-10-10（10-10 >= 03-15）→ 6
    const stats = computeAboutStats(['2020-03-15', '2026-10-10'])
    expect(stats.years).toBe(6)
  })

  it('月日相同：按整年差，不减一', () => {
    expect(computeAboutStats(['2020-03-15', '2025-03-15']).years).toBe(5)
  })

  it('月日未到起始日：向下减一年', () => {
    // 2020-03-15 → 2026-01-02（01-02 < 03-15）→ 5 整年余
    expect(computeAboutStats(['2020-03-15', '2026-01-02']).years).toBe(5)
  })

  it('自然年边界：12-31 → 次年 01-01，跨度为 0', () => {
    expect(computeAboutStats(['2024-12-31', '2025-01-01']).years).toBe(0)
  })

  it('闰日参与的月日比较', () => {
    // 02-29 → 次年 02-28：未到起始月日 → 0；到 03-01 → 1
    expect(computeAboutStats(['2024-02-29', '2025-02-28']).years).toBe(0)
    expect(computeAboutStats(['2024-02-29', '2025-03-01']).years).toBe(1)
  })

  it('同一年内跨度始终为 0', () => {
    expect(computeAboutStats(['2026-01-01', '2026-12-31']).years).toBe(0)
  })
})
