import { describe, expect, it } from 'vitest'
import { buildMapUrl, parseCopyrightGeo } from '~/utils/geo-parse'

/**
 * geo-parse 单测：用例均取自真实 Bing copyright，
 * 固定启发式解析口径，防止词表 / 拆分逻辑调整时出现回归。
 */
describe('parseCopyrightGeo - 空输入与规范化', () => {
  const empty = { chain: [], country: '', admin: '', place: '' }

  it('undefined / null / 空字符串返回全空结果', () => {
    expect(parseCopyrightGeo(undefined)).toEqual(empty)
    expect(parseCopyrightGeo(null)).toEqual(empty)
    expect(parseCopyrightGeo('')).toEqual(empty)
  })

  it('字面量 \'undefined\' 视为缺失', () => {
    expect(parseCopyrightGeo('undefined')).toEqual(empty)
  })

  it('仅含版权块时返回空结果', () => {
    expect(parseCopyrightGeo('(© NASA/Getty Images)')).toEqual(empty)
  })

  it('剥离尾部版权块后解析', () => {
    const info = parseCopyrightGeo('史密斯洛克州立公园，俄勒冈 (© Manuela Durson/Getty Images)')
    expect(info.chain).toEqual(['史密斯洛克州立公园', '俄勒冈'])
    expect(info.country).toBe('')
    // 「俄勒冈」无州后缀，isAdminLike 不命中，故保留在 place 中
    expect(info.admin).toBe('')
    expect(info.place).toBe('史密斯洛克州立公园 · 俄勒冈')
  })

  it('解码 HTML 实体后再剥离版权块（&nbsp;）', () => {
    const info = parseCopyrightGeo(
      '棕榈滩的毯子章鱼，佛罗里达州 &nbsp;(© Steven Kovacs/Minden Pictures)',
    )
    expect(info.chain).toEqual(['佛罗里达州'])
    expect(info.admin).toBe('佛罗里达州')
  })
})

describe('parseCopyrightGeo - 多段地理链', () => {
  it('完整链：具体地点 + 行政区 + 国家', () => {
    const info = parseCopyrightGeo('翡翠湾和范内特岛, 太浩湖, 加利福尼亚州, 美国 (© Bill Stevenson/Cavan Images)')
    expect(info.chain).toEqual(['翡翠湾和范内特岛', '太浩湖', '加利福尼亚州', '美国'])
    expect(info.country).toBe('美国')
    expect(info.admin).toBe('加利福尼亚州')
    expect(info.place).toBe('翡翠湾和范内特岛 · 太浩湖')
  })

  it('具体地点 + 州 + 国家（中文逗号）', () => {
    const info = parseCopyrightGeo('史密斯岩州立公园, 俄勒冈州, 美国 (© Alex Ratson/Getty Images)')
    expect(info.chain).toEqual(['史密斯岩州立公园', '俄勒冈州', '美国'])
    expect(info.country).toBe('美国')
    expect(info.admin).toBe('俄勒冈州')
    expect(info.place).toBe('史密斯岩州立公园')
  })
})

describe('parseCopyrightGeo - 主体误判防护', () => {
  it('「加拿大猞猁」不得命中国家，仅保留蒙大拿州', () => {
    const info = parseCopyrightGeo('加拿大猞猁，蒙大拿州 (© Alan and Sandy Carey/Minden Pictures)')
    expect(info.chain).toEqual(['蒙大拿州'])
    expect(info.country).toBe('')
    expect(info.admin).toBe('蒙大拿州')
  })

  it('「中国新年灯笼」不得命中国家', () => {
    const info = parseCopyrightGeo('除夕夜的中国新年灯笼 (© Toa55/Getty Images)')
    expect(info.chain).toEqual([])
    expect(info.country).toBe('')
  })

  it('「中国春节传统汉字福」不得命中国家', () => {
    const info = parseCopyrightGeo('中国春节传统汉字“福” (© DuKai摄影师/Getty Images)')
    expect(info.chain).toEqual([])
  })

  it('春节段不命中国家；前段兜底扫描可识别真实城市西安', () => {
    const info = parseCopyrightGeo('灯光秀点亮夜幕中的西安城墙，中国春节 (© Eastimages/Getty Images)')
    expect(info.country).toBe('')
    expect(info.chain).toEqual(['西安'])
  })
})

describe('parseCopyrightGeo - 单段内嵌地点', () => {
  it('「在…沉睡」中提取国家', () => {
    const info = parseCopyrightGeo('北极熊在加拿大沉睡')
    expect(info.chain).toEqual(['加拿大'])
    expect(info.country).toBe('加拿大')
  })

  it('段首国家前缀 + 词表地名', () => {
    const info = parseCopyrightGeo('柬埔寨吴哥窟的日出')
    expect(info.country).toBe('柬埔寨')
    expect(info.chain).toContain('吴哥窟')
    expect(info.chain).toContain('柬埔寨')
  })
})

describe('parseCopyrightGeo - 英文市场文本', () => {
  it('「 in 」切点提取国家（Quiver trees in Namibia）', () => {
    const info = parseCopyrightGeo('Quiver trees in Namibia (© Fotofeeling/DEEPOL by plainpicture)')
    expect(info.chain).toEqual(['Namibia'])
    expect(info.country).toBe('Namibia')
  })

  it('英文行政区词表识别（Santa Cruz, California）', () => {
    const info = parseCopyrightGeo('Natural Bridges State Beach in Santa Cruz, California (© Jim Patterson/Tandem Stills + Motion)')
    expect(info.chain).toContain('California')
    expect(info.country).toBe('')
  })
})

describe('buildMapUrl', () => {
  it('生成百度地图搜索链接并编码查询词', () => {
    expect(buildMapUrl('蒙大拿州')).toBe('https://map.baidu.com/search/%E8%92%99%E5%A4%A7%E6%8B%BF%E5%B7%9E')
  })

  it('保留特殊字符的编码结果', () => {
    const url = buildMapUrl('史密斯洛克州立公园 俄勒冈')
    expect(url.startsWith('https://map.baidu.com/search/')).toBe(true)
    expect(decodeURIComponent(url.slice('https://map.baidu.com/search/'.length))).toBe('史密斯洛克州立公园 俄勒冈')
  })
})
