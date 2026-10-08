/**
 * Bing 壁纸地理信息启发式解析
 *
 * Bing 的 copyright 形如「主体描述，具体地点，行政区，国家 (© Owner/Agency)」，
 * 各段之间没有结构化标记，主体与地点混排。本工具通过地理词表（国家 / 行政区 /
 * 知名地区）、地名后缀（…州 / …省 / …国家公园 等）与国家前缀，从版权文本
 * **尾部**贪心识别地理链，并把主体描述与地点分离。
 *
 * 设计原则：宁缺毋滥。识别不出可靠地点时返回空地点链，由 UI 隐藏地点行，
 * 避免把「红绿金刚鹦鹉」之类的主体当成地名。
 *
 * 纯前端计算、无外部依赖、SSR 安全。
 */

/** 解析结果：从版权文本中识别出的地理链（按「具体 → 国家」顺序）。 */
export interface GeoInfo {
  /** 具体地点链（去版权方、去主体后的全部地理段，如「张掖国家地质公园·甘肃省·中国」） */
  chain: string[]
  /** 最末端国家 / 国家级地区（可能为空） */
  country: string
  /** 中间行政区（省 / 州 / 大区 / 方向地区等，可能为空） */
  admin: string
  /** 具体地点（国家与行政区之外的前段，可能为空） */
  place: string
}

// ---------------------------------------------------------------------------
// 词表：国家 / 国家级地区
// ---------------------------------------------------------------------------

/**
 * 国家与国家级地区。含 Bing 版权文本中出现过的中、英文写法。
 * 英格兰 / 苏格兰 / 威尔士 / 北爱尔兰虽属英国，但 Bing 文本中常作为末端
 * 地区单独出现，按国家级地区对待。
 */
const COUNTRIES = new Set([
  // 东亚 / 东南亚
  '中国',
  '日本',
  '韩国',
  '朝鲜',
  '蒙古',
  '蒙古国',
  '泰国',
  '越南',
  '柬埔寨',
  '老挝',
  '缅甸',
  '马来西亚',
  '新加坡',
  '菲律宾',
  '印度尼西亚',
  '印尼',
  '文莱',
  '马尔代夫',
  '东帝汶',
  // 南亚 / 中亚 / 西亚
  '印度',
  '巴基斯坦',
  '尼泊尔',
  '不丹',
  '孟加拉国',
  '孟加拉',
  '斯里兰卡',
  '阿富汗',
  '哈萨克斯坦',
  '吉尔吉斯斯坦',
  '乌兹别克斯坦',
  '土库曼斯坦',
  '塔吉克斯坦',
  '土耳其',
  '伊朗',
  '伊拉克',
  '以色列',
  '黎巴嫩',
  '叙利亚',
  '约旦',
  '沙特阿拉伯',
  '阿拉伯联合酋长国',
  '阿曼',
  '卡塔尔',
  '科威特',
  '也门',
  '巴林',
  '巴勒斯坦',
  '亚美尼亚',
  '格鲁吉亚',
  // 欧洲
  '英国',
  '德国',
  '法国',
  '意大利',
  '西班牙',
  '葡萄牙',
  '荷兰',
  '比利时',
  '瑞士',
  '奥地利',
  '瑞典',
  '挪威',
  '芬兰',
  '丹麦',
  '冰岛',
  '爱尔兰',
  '希腊',
  '波兰',
  '捷克共和国',
  '捷克',
  '匈牙利',
  '罗马尼亚',
  '保加利亚',
  '斯洛文尼亚',
  '斯洛文尼亚共和国',
  '斯洛伐克',
  '克罗地亚',
  '塞尔维亚',
  '黑山',
  '波斯尼亚和黑塞哥维那',
  '北马其顿',
  '阿尔巴尼亚',
  '科索沃',
  '爱沙尼亚',
  '拉脱维亚',
  '立陶宛',
  '俄罗斯',
  '乌克兰',
  '白俄罗斯',
  '摩尔多瓦',
  '摩尔多瓦共和国',
  '卢森堡',
  '摩纳哥',
  '安道尔',
  '列支敦士登',
  '圣马力诺',
  '梵蒂冈',
  '马耳他',
  '塞浦路斯',
  // 北美
  '美国',
  '加拿大',
  '墨西哥',
  '危地马拉',
  '伯利兹',
  '洪都拉斯',
  '萨尔瓦多',
  '尼加拉瓜',
  '哥斯达黎加',
  '巴拿马',
  '古巴',
  '牙买加',
  '多米尼加',
  '多米尼加共和国',
  '多米尼克',
  '波多黎各',
  '巴哈马',
  '百慕大',
  '开曼群岛',
  '特立尼达和多巴哥',
  '巴巴多斯',
  '阿鲁巴',
  // 南美
  '巴西',
  '阿根廷',
  '智利',
  '秘鲁',
  '哥伦比亚',
  '委内瑞拉',
  '厄瓜多尔',
  '玻利维亚',
  '巴拉圭',
  '乌拉圭',
  '圭亚那',
  '苏里南',
  '法属圭亚那',
  // 非洲
  '埃及',
  '南非',
  '摩洛哥',
  '肯尼亚',
  '坦桑尼亚',
  '坦桑利亚',
  '纳米比亚',
  '博茨瓦纳',
  '乌干达',
  '埃塞俄比亚',
  '卢旺达',
  '赞比亚',
  '津巴布韦',
  '马达加斯加',
  '毛里求斯',
  '塞舌尔',
  '突尼斯',
  '阿尔及利亚',
  '利比亚',
  '苏丹',
  '南苏丹',
  '尼日利亚',
  '加纳',
  '塞内加尔',
  '喀麦隆',
  '安哥拉',
  '莫桑比克',
  '佛得角',
  '多哥',
  '贝宁',
  '科特迪瓦',
  '利比里亚',
  '塞拉利昂',
  '几内亚',
  '马里',
  '布基纳法索',
  '尼日尔',
  '乍得',
  '中非',
  '刚果',
  '民主刚果',
  '加蓬',
  '赤道几内亚',
  '马拉维',
  '莱索托',
  '斯威士兰',
  // 大洋洲
  '澳大利亚',
  '新西兰',
  '巴布亚新几内亚',
  '斐济',
  '萨摩亚',
  '汤加',
  '瓦努阿图',
  '所罗门群岛',
  '基里巴斯',
  '密克罗尼西亚',
  '帕劳',
  '瑙鲁',
  '图瓦卢',
  '马绍尔群岛',
  // 构成国 / 属地 / 大区
  '英格兰',
  '苏格兰',
  '威尔士',
  '北爱尔兰',
  '法属波利尼西亚',
  '新喀里多尼亚',
  '福克兰群岛',
  '法罗群岛',
  '格陵兰',
  '格陵兰岛',
  '加那利群岛',
  '留尼汪',
  '马约特',
  '瓜德罗普',
  '马提尼克',
  '直布罗陀',
  // 天文 / 大洋（Bing 偶用）
  '南极洲',
  '南极',
  '北极',
  '月球',
  '火星',
  '水星',
  '木星',
  '金星',
  '土星',
  '海王星',
  '天王星',
  '地中海',
  '加勒比海',
  '红海',
  '南大洋',
  '北大西洋',
  '南大西洋',
  '中太平洋',
  '南太平洋',
  '印度洋',
  '太平洋',
  '大西洋',
  '非洲南部',
  '非洲',
  '欧洲',
  '东南亚',
  '西伯利亚',
  // 英文（Bing 市场偶尔不翻译）
  'France',
  'Germany',
  'Spain',
  'Mexico',
  'Indonesia',
  'England',
  'Greece',
  'Romania',
  'Norway',
  'Thailand',
  'Costa Rica',
  'Guatemala',
  'Montana',
  'Utah',
  'Georgia',
  'Hawaii',
  'Denmark',
  'South Korea',
  'Hong Kong SAR',
  'China',
  'Japan',
  'Poland',
  'Namibia',
  // Bing 文本中出现过的笔误写法（保留以恢复地理链）
  '意大利亚',
  '乌兹别克斯坦撒',
  '卡特尔',
  '坦桑利亚',
])

// ---------------------------------------------------------------------------
// 词表：行政区 / 知名地区（精确匹配，无通用后缀也能识别）
// ---------------------------------------------------------------------------

/**
 * 行政区 / 知名地区（精确匹配）。收录三类：
 * 1. 无「州 / 省」后缀的州、地区（加利福尼亚、昆士兰、普罗旺斯）；
 * 2. 知名城市（京都、巴黎、芝加哥）；
 * 3. 知名自然地标与岛屿（吴哥窟、大堡礁、巴塔哥尼亚）。
 */
const KNOWN_PLACES = new Set([
  // —— 美国：无「州」后缀的州 / 地区 ——
  '加利福尼亚',
  '德克萨斯',
  '得克萨斯',
  '夏威夷',
  '密歇根',
  '俄勒冈',
  '弗吉尼亚',
  '佛罗里达',
  '阿拉巴马',
  '科罗拉多',
  '亚利桑那',
  '蒙大拿',
  '佐治亚',
  '缅因',
  '威斯康星',
  '路易斯安那',
  '宾夕法尼亚',
  '新罕布什尔',
  '新泽西',
  '北卡罗来纳',
  '南卡罗来纳',
  '华盛顿',
  '纽约',
  '阿拉斯加',
  '内华达',
  '爱达荷',
  '怀俄明',
  '犹他',
  '马萨诸塞',
  '马里兰',
  '明尼苏达',
  '密苏里',
  '俄亥俄',
  '印第安纳',
  '田纳西',
  '肯塔基',
  '阿肯色',
  '密西西比',
  '爱荷华',
  '伊利诺伊',
  '堪萨斯',
  '内布拉斯加',
  '俄克拉荷马',
  '新墨西哥',
  '北达科他',
  '南达科他',
  '佛蒙特',
  '康涅狄格',
  '罗德岛',
  '特拉华',
  '西弗吉尼亚',
  // —— 美国城市 / 地标 ——
  '纽约市',
  '旧金山',
  '洛杉矶',
  '芝加哥',
  '波士顿',
  '西雅图',
  '迈阿密',
  '新奥尔良',
  '查尔斯顿',
  '圣地亚哥',
  '旧金山湾',
  '加州旧金山',
  '加州',
  '大烟山国家公园',
  '大沼泽地国家公园',
  '优胜美地国家公园',
  '大峡谷国家公园',
  '拱门国家公园',
  '锡安国家公园',
  '纪念碑谷',
  '纳瓦霍族保留地',
  '纳瓦霍族',
  '索尔顿海',
  '蒙特雷湾',
  '戴维斯',
  '格洛斯特',
  '帕西菲克格罗夫',
  '大草原溪红杉州立公园',
  '大弯国家公园',
  '丘陵地',
  '火山国家公园',
  '奥林匹克国家公园',
  '峡谷地国家公园',
  '大沙丘国家公园',
  '恶地国家公园',
  '卡特迈国家公园',
  '朱红悬崖国家纪念碑',
  '皮斯加国家森林',
  '芬格湖群',
  '索诺拉沙漠',
  '夏威夷火山国家公园',
  // —— 加拿大：无后缀省 / 地区 ——
  '努纳武特',
  '魁北克',
  '育空',
  '育空地区',
  '曼尼托巴',
  '新不伦瑞克',
  '阿尔伯塔',
  '艾伯塔',
  '安大略',
  '不列颠哥伦比亚',
  '萨斯喀彻温',
  '温哥华',
  '渥太华',
  '多伦多',
  '蒙特利尔',
  '贾斯珀国家公园',
  // —— 英国：构成国地区 / 郡 / 城市 ——
  '苏格兰高地',
  '康沃尔',
  '康沃尔郡',
  '多塞特',
  '德文郡',
  '诺福克郡',
  '诺福克',
  '汉普郡',
  '牛津',
  '伦敦',
  '坎布里亚',
  '多佛尔',
  '伯恩茅斯',
  '北威尔士',
  '布什米尔斯',
  '安特里姆',
  '贝尔法斯特',
  '卡迪夫',
  '怀特岛',
  '东约克郡',
  '南艾尔郡',
  '艾尔',
  '安布尔塞德',
  '塔尔图',
  '峰区国家公园',
  '湖区',
  '英格兰湖区',
  '侏罗纪海岸',
  '斯诺登尼亚国家公园',
  '雪墩山国家公园',
  '滨海韦斯顿北索美塞得',
  '埃文河畔斯特拉特福',
  '圣迈克尔山',
  '黑暗树篱',
  '内斯湖',
  '厄克特城堡',
  // —— 欧洲大陆：大区 / 城市 / 地标 ——
  '普罗旺斯',
  '诺曼底',
  '布列塔尼',
  '科西嘉',
  '阿尔萨斯',
  '佩里戈尔',
  '阿尔卑斯省',
  '萨瓦',
  '上巴伐利亚',
  '巴伐利亚',
  '萨克森-安哈尔特',
  '图林根',
  '莱茵兰-普法尔茨州',
  '施泰因',
  '伦格里斯',
  '纽伦堡',
  '罗滕堡',
  '贝希特斯加登',
  '上维森塔尔',
  '波罗的海',
  '巴黎',
  '马赛',
  '里昂',
  '布雷斯特',
  '夏慕尼',
  '阿摩尔滨海省',
  '洛特',
  '利翁湾',
  '圣米歇尔山',
  '安达卢西亚',
  '埃斯特雷马杜拉',
  '科尔多瓦',
  '莱昂',
  '莱里达',
  '加的斯',
  '龙达小镇',
  '龙达',
  '韦斯卡',
  '塞哥维亚',
  '萨拉戈萨',
  '巴利亚多利德',
  '塔拉戈纳萨洛',
  '阿斯图里亚斯省',
  '滨海托萨',
  '桑蒂蓬塞镇',
  '马略卡岛',
  '库肯霍夫花园',
  '利塞',
  '普埃布拉',
  '格劳宾登州',
  '威尼斯',
  '皮埃蒙特',
  '博尔扎诺',
  '莱切',
  '佩鲁贾',
  '博比奥',
  '博马尔佐花园',
  '蒙帕赛诺',
  '马焦雷湖',
  '西西里岛',
  '撒丁岛',
  '那不勒斯',
  '罗马',
  '米兰',
  '佛罗伦萨',
  '阿尔卑斯山',
  '多弗勒山-松达尔国家',
  '阿姆斯特丹',
  '弗莱福兰',
  '纳穆尔',
  '佛兰德',
  '圣珀尔滕',
  '坦海姆塔尔',
  '萨尔茨堡',
  '魏森湖',
  '巴德加斯坦',
  '格林德瓦',
  '采尔马特',
  '卢塞恩',
  '纳沙泰尔',
  '塞斯卡山谷',
  '伯尔尼',
  '阿尔卑斯',
  '雷克雅未克',
  '瓦特纳冰原',
  '南海岸',
  '日德兰',
  '奥胡斯',
  '库萨莫',
  '拉普兰',
  '萨里山',
  '萨雷克国家公园',
  '斯瓦尔巴群岛',
  '斯凯岛',
  '亚速尔群岛',
  '莫斯塔尔',
  '索奇河',
  '库尔斯沙嘴',
  '凯尔基尼湖',
  '戈尔韦湾',
  '利默里克',
  '佩列沙茨半岛',
  '佩普斯湖',
  '上斯瓦涅季',
  '亚马逊',
  '柏林',
  '慕尼黑',
  'Munich',
  '波尔图',
  // —— 俄罗斯 / 独联体 ——
  '圣彼得堡',
  '莫斯科',
  '卡累利阿',
  '拉杜日内市',
  '西伯利亚',
  // —— 亚洲 ——
  '姬路',
  '京都',
  '奈良',
  '北海道',
  '长野县',
  '安昙野',
  '小樽',
  '拉贾斯坦',
  '焦特布尔',
  '加尔各答',
  '果阿',
  '喀拉拉',
  '阿萨姆',
  '喜马偕尔',
  '西孟加拉',
  '卡纳塔克',
  '马哈拉施特拉',
  '古瓦哈提',
  '浦那',
  '阿拉普扎',
  '慕纳尔',
  '波斯波利斯',
  '伊斯法罕',
  '南邦',
  '大城府',
  '嘉来',
  '广义',
  '安沛省',
  '波拉克',
  '宿务',
  '吴哥窟',
  '巴厘岛',
  '金边',
  '棉花堡',
  '达利安',
  '阿德亚曼',
  '伊斯坦布尔',
  '首尔',
  '曹溪山道立公园',
  // —— 中国：省 / 城市 / 地标 ——
  '上海',
  '北京',
  '成都',
  '南京',
  '西安',
  '无锡',
  '佛山',
  '桂林',
  '四川',
  '山西',
  '湖南',
  '内蒙古',
  '四姑娘山',
  '梵净山',
  '张家界',
  '陆家嘴金融贸易区',
  '玄武湖公园',
  '武侯祠',
  '锦里街',
  '杭州西湖',
  '运城盐湖',
  '常州翠竹公园',
  // —— 大洋洲 ——
  '昆士兰',
  '塔斯马尼亚',
  '西澳大利亚',
  '南澳大利亚',
  '珀斯',
  '大堡礁',
  '宁加洛珊瑚礁',
  '哈梅林浦',
  '怀阿拉',
  '北岛',
  '南岛',
  '北地',
  '陶波湖',
  '奥拉基',
  // —— 拉美 ——
  '巴塔哥尼亚',
  '马托格罗索',
  '巴雷里尼亚斯市',
  '潘塔纳尔保护区',
  '里约热内卢',
  '科恰班巴',
  '坎佩切',
  '乔鲁拉',
  '加利福尼亚湾',
  '瓜塔佩',
  '科金博',
  '圣克鲁斯',
  '洛斯马诺斯洞穴',
  // —— 非洲 ——
  '林波波河',
  '开普敦',
  '卡帕马私人野生动物保护区',
  '拉拉班加',
  '卢克索古城',
  '阿斯旺',
  '塔塔温区',
  '塞伦盖蒂国家公园',
  '塔西拉克',
  // —— 知名自然地标 / 群岛 ——
  '科隆群岛',
  '加拉帕戈斯',
  '毛伊岛',
  '加那利群岛',
  '波拉波拉岛',
  '玛玛努卡群岛',
  '马尔代夫',
  '迪斯科湾',
  '伊卢利萨特',
  '巴芬岛',
  '丹科岛',
  '达尔文岛',
  '莫努里基岛',
  '斯潘塞湾',
  '新喀里多尼亚',
  '法属波利尼西亚',
  '福克兰群岛',
  // 英文（部分市场版权未翻译）
  'California',
  'Santa Cruz',
])

// ---------------------------------------------------------------------------
// 地名后缀与方向词
// ---------------------------------------------------------------------------

/** 保护地类后缀：命中即可靠，主体几乎不会以这些结尾。 */
const PARK_SUFFIXES = [
  '国家公园',
  '国家森林公园',
  '国家地质公园',
  '国家海岸',
  '国家湖滨区',
  '国家纪念碑',
  '国家植物园',
  '地质公园',
  '自然公园',
  '州立公园',
  '省立公园',
  '自然保护区',
  '野生动物保护区',
  '私人野生动物保护区',
  '保护区',
  '保留地',
  '风景名胜区',
  '风景区',
  '历史公园',
  '植物园',
  '森林公园',
  '历史遗址',
  '国家森林',
  '州立森林',
  '纪念公园',
  '州立海滩',
  'Wildlife Refuge',
  'National Park',
  'State Beach',
]

/** 行政区类后缀（「城区」结尾单独排除）。 */
const ADMIN_SUFFIXES = [
  '自治区',
  '特别行政区',
  '省',
  '市',
  '州',
  '郡',
  '县',
  '区',
  '镇',
  '邦',
  '大区',
  '地区',
]

/** 自然地理后缀：独立段命中时需保守检查，防主体（…的银河 / 从…河）误吞。 */
const NATURAL_SUFFIXES = [
  '半岛',
  '群岛',
  '列岛',
  '岛屿',
  '岛',
  '高地',
  '谷地',
  '河谷',
  '峡谷',
  '沙漠',
  '盆地',
  '草原',
  '湿地',
  '海峡',
  '海湾',
  '海岸',
  '海滩',
  '沙滩',
  '三角洲',
  '山脉',
  '山麓',
  '湖区',
  '冰原',
  '盐湖',
  '盐沼',
  '沼泽',
  '河流',
  '河',
  '湖',
  '峰',
  '山口',
  '山谷',
  '沙嘴',
  '沙丘',
  '瀑布',
  '边境',
  'Mountains',
  'Mountain',
  'Beach',
  'Lake',
  'Island',
  'Islands',
  'Bay',
  'River',
  'Valley',
  'Fall',
  'Stadion',
]

const GEO_SUFFIXES = [...PARK_SUFFIXES, ...ADMIN_SUFFIXES, ...NATURAL_SUFFIXES]

/** 段中内嵌后缀时允许向前切分的后缀（自然 / 保护地类，不含单字行政区）。 */
const INNER_CUT_SUFFIXES = [
  ...PARK_SUFFIXES,
  '半岛',
  '群岛',
  '列岛',
  '岛屿',
  '高地',
  '谷地',
  '河谷',
  '峡谷',
  '沙漠',
  '盆地',
  '草原',
  '湿地',
  '海峡',
  '海湾',
  '海岸',
  '海滩',
  '沙滩',
  '三角洲',
  '山脉',
  '冰原',
  '盐湖',
  '盐沼',
  '瀑布',
]

/**
 * 国家 / 行政区前缀：段以这些开头时，把段拆为「地名…+ 前缀（国家）」。
 * 用于「美国加利福尼亚州」「德国巴伐利亚」「印度尼西亚巴厘岛」等复合段。
 *
 * 多段尾部贪心场景下，前缀命中且剩余无地理信号时也宽松接受；
 * 单段场景需配合剩余部分的地理信号，避免「中国新年」「中国梅花」误判。
 */
const COUNTRY_PREFIXES = [
  '美国',
  '英国',
  '德国',
  '法国',
  '意大利',
  '西班牙',
  '加拿大',
  '澳大利亚',
  '印度',
  '印度尼西亚',
  '印尼',
  '日本',
  '挪威',
  '新西兰',
  '俄罗斯',
  '巴西',
  '阿根廷',
  '智利',
  '墨西哥',
  '南非',
  '埃及',
  '土耳其',
  '泰国',
  '越南',
  '菲律宾',
  '柬埔寨',
  '比利时',
  '奥地利',
  '瑞士',
  '芬兰',
  '瑞典',
  '丹麦',
  '冰岛',
  '希腊',
  '葡萄牙',
  '荷兰',
  '爱尔兰',
  '立陶宛',
  '玻利维亚',
  '哥伦比亚',
  '厄瓜多尔',
  '孟加拉国',
  '乌兹别克斯坦',
  '吉尔吉斯斯坦',
  '北爱尔兰',
  '威尔士',
  '苏格兰',
  '英格兰',
  '法属',
  '佛得角',
  '尼泊尔',
  '中国',
  '加纳',
  '格陵兰岛',
  '多米尼克',
  '亚美尼亚',
  '格鲁吉亚',
  '捷克共和国',
  '爱沙尼亚',
  '克罗地亚',
  '百慕大',
]

/** 前缀按长度降序，保证最长匹配（印度尼西亚 优先于 印度）。 */
const PREFIX_SORTED = [...COUNTRY_PREFIXES].sort((a, b) => b.length - a.length)

/** 前缀拆分后需要排除的主体开头（节日 / 泛指物）。 */
const SUBJECT_BLOCK_RE = /^(?:新年|春节|除夕|大年初一|中秋|端午|清明|七夕|元宵|万圣节|复活节|排灯节|洒红节|圈羊节|啤酒节|Oktoberfest|舞狮|长城|梅花|汉字|灯笼|桃花|荷花|樱花|传统节日|传统汉字)/

/** 复合段前缀拆分后需排除的非地名剩余 */
const NON_GEO_REST = new Set([
  '新年',
  '春节',
  '梅花',
  '新年灯笼',
  '传统节日端午节',
  '舞狮',
  '长城',
  '传统汉字“福”',
  '西南',
  '西北部',
  '沉睡',
])

/** 方向词结尾的段（无国家时也可作行政 / 大区级地区）。 */
const DIRECTION_RE = /(?:东南部|东北部|西南部|西北部|南部|北部|东部|西部|中部|内陆)$/

/** 地理提示字：片段含这些字视为带地理信号（「港」后不接「口」，港口为泛指）。 */
const GEO_HINT_RE = /[山川河湖海湾岛滩谷峰瀑溪礁岭洋洲冰苔沙雪原]|港(?!口)|森林/

/** 切点：在这些位置把片段切开，逐段找地理信号。 */
const CUT_RE = /[的中上在于从]|附近|周围|一带/

/** 段首国家 + 「在」后常见动词性剩余，允许命中国家。 */
const VERB_TAIL_RE = /^(?:沉睡|冬眠|觅食|漫步|奔跑|游泳|嬉戏|玩耍|捕猎|休息|睡觉|迁徙|飞行|翱翔|捕食|狩猎|饮水|吃草|小憩)/

/** 作 tail 时不拆的纯地理区域词（伯尔尼 + 高地 不应拆为两段）。 */
const PURE_GEO_TAIL = new Set([
  '高地',
  '谷地',
  '河谷',
  '湖区',
  '山区',
  '草原',
  '湿地',
  '苔原',
  '平原',
  '沙漠',
])

// ---------------------------------------------------------------------------
// 基础判定
// ---------------------------------------------------------------------------

/** 判断候选串是否以某类地名后缀结尾（候选需有实际地理内容，且不能仅等于后缀）。 */
function endsWithSuffix(candidate: string, suffixes: string[]): boolean {
  return suffixes.some(suffix => candidate.endsWith(suffix) && candidate.length > suffix.length)
}

/** 判断候选串是否以任意地名后缀结尾。 */
function endsWithGeoSuffix(candidate: string): boolean {
  return endsWithSuffix(candidate, GEO_SUFFIXES)
}

/**
 * 若候选串以词表地名开头，返回该地名（取最长匹配）；否则返回空串。
 * 地名之后须到段尾或紧跟切点，避免「巴黎时装周」之类误判。
 */
function leadingKnownPlace(candidate: string): string {
  let best = ''
  for (const place of KNOWN_PLACES) {
    if (!candidate.startsWith(place) || place.length <= best.length)
      continue
    const after = candidate[place.length]
    if (!after || /[，,。、的附近中上在于]/.test(after))
      best = place
  }
  return best
}

/**
 * 在整段文本任意位置寻找被切点包围的国家（「在…沉睡」「从…看到」「…周围」）。
 * 仅返回边界明确的国家，避免「中国新年」之类误判。
 */
function findCountryInSegment(segment: string): string {
  let best = ''
  for (const country of COUNTRIES) {
    const at = segment.indexOf(country)
    if (at < 0 || country.length <= best.length)
      continue
    const before = segment[at - 1] || ''
    const rest = segment.slice(at + country.length)
    const after = rest[0] || ''
    // 国家前需为切点 / 介词 / 段首；国家后需为切点 / 段尾
    const beforeOk = at === 0 || /[在从于，,、的和与连]/.test(before)
    let afterOk = !after || /[，,。、的附近中上在于与和周]/.test(after)
    // 「北极熊在加拿大沉睡」：国家在「在」之后、动词之前
    if (!afterOk && before === '在' && VERB_TAIL_RE.test(rest))
      afterOk = true
    if (beforeOk && afterOk)
      best = country
  }
  return best
}

/**
 * 把地名部分按「具体地点 + 行政区」拆分，如
 * 「缅因州米利诺基特」→ [米利诺基特, 缅因州]；
 * 「纽约长岛」→ [长岛, 纽约]。
 * 仅在宽松（多段尾段）模式启用；无可靠切点时原样返回。
 */
function splitAdminPlace(part: string, lenient: boolean): string[] {
  if (!lenient)
    return [part]
  part = part.replace(/(附近|周围|一带)$/, '')
  // 词表地名作行政区前缀（城市 / 州），剩余短句无虚词时拆分
  for (const known of KNOWN_PLACES) {
    if (part.startsWith(known) && part.length > known.length) {
      const tail = part.slice(known.length)
      // tail 以行政后缀开头说明 known 不完整（如 亚利桑那 + 州…），交给正则
      if (tail.length >= 2
        && !/^[省州市邦郡县大区地]/.test(tail)
        && !PURE_GEO_TAIL.has(tail)
        && !/[的了着过和与及在于是中上下里内外附周]/.test(tail)) {
        return [tail, known]
      }
    }
  }
  // 行政区后缀词作前缀（…州 / …省 / …市 / …邦 / …郡）
  const m = part.match(/^.+?([省州市邦郡县]|自治区|特别行政区|大区)/)
  if (m && m[0]!.length < part.length) {
    const head = m[0]!
    const tail = part.slice(head.length)
    if (tail.length >= 2
      && !PURE_GEO_TAIL.has(tail)
      && !/[的了着过和与及在于是中上下里内外附周]/.test(tail)) {
      return [tail, head]
    }
  }
  return [part]
}

/**
 * 在无国家前缀的剩余串中找首个地理片段（按切点切开逐段判断）。
 * 返回「具体地点 → 行政区」顺序；无信号返回空数组。
 */
function firstGeoParts(rest: string): string[] {
  // 整段即以词表地名开头且到段尾
  const leadAll = leadingKnownPlace(rest)
  if (leadAll && leadAll.length === rest.length)
    return [leadAll]

  for (const frag of rest.split(CUT_RE)) {
    if (!frag)
      continue
    if (KNOWN_PLACES.has(frag))
      return [frag]
    // 片段可做「具体地点 + 行政区」二次拆分
    if (endsWithGeoSuffix(frag) || GEO_HINT_RE.test(frag)) {
      const sub = splitAdminPlace(frag, true)
      return sub
    }
    // 后缀内嵌在片段中（马利海滩鸟瞰图 → 马利海滩）
    const inner = innerSuffixPrefix(frag)
    if (inner)
      return [inner]
  }
  return []
}

/** 片段内部寻找最早结束的自然 / 保护地后缀，返回其前缀部分。 */
function innerSuffixPrefix(frag: string): string {
  let bestEnd = -1
  let best = ''
  for (const suf of INNER_CUT_SUFFIXES) {
    const at = frag.indexOf(suf)
    if (at >= 2) {
      const end = at + suf.length
      if (bestEnd < 0 || end < bestEnd) {
        bestEnd = end
        best = frag.slice(0, end)
      }
    }
  }
  return best
}

/** 尝试「地名…+ 国家前缀」拆分；地名部分还可再拆为「具体地点 + 行政区」。 */
function splitByCountryPrefix(segment: string, lenient: boolean): string[] | null {
  for (const prefix of PREFIX_SORTED) {
    if (!segment.startsWith(prefix) || segment.length <= prefix.length)
      continue
    const rest = segment.slice(prefix.length)
    if (NON_GEO_REST.has(rest) || SUBJECT_BLOCK_RE.test(rest))
      continue
    // 「X的Y」：国家精度可靠；Y 为节日 / 泛指物时排除
    if (rest.startsWith('的')) {
      const after = rest.slice(1)
      if (SUBJECT_BLOCK_RE.test(after))
        continue
      return [prefix]
    }
    // 在剩余串中按切点找地理片段
    const parts = firstGeoParts(rest)
    if (parts.length > 0)
      return [...parts, prefix]
    // 宽松模式：无明确信号也接受（多段尾段，如 格陵兰岛塔西拉克）；
    // 剩余部分至少 3 字，避免「加拿大猞猁」把动物名（猞猁）当地名
    if (lenient && rest.length >= 3) {
      const sub = splitAdminPlace(rest, true)
      return [...sub, prefix]
    }
  }
  return null
}

/**
 * 去掉地点后缀之前的主体描述。段以可靠后缀（保护地 / 自然后缀）结尾，但中间
 * 含有切点（的 / 上 / 中 / 在 …）时，取距后缀最近的切点之后部分，如
 * 「雷暴下的大峡谷国家公园」→「大峡谷国家公园」；
 * 「大峡谷哈瓦苏溪上的海狸瀑布」→「海狸瀑布」。
 *
 * @param segment   待裁剪的段
 * @param suffixes  段尾可能匹配的后缀集合
 * @param includeDe 是否在「的 / 以 / 为 / 沿」处也切：自然后缀段开启；
 *                  保护地段关闭，因「布里瓦德附近的皮斯加国家森林」中前段是
 *                  修饰地名。
 */
function trimBeforeSuffix(segment: string, suffixes: string[], includeDe: boolean): string {
  // 不含「里」：音译地名中「里」极常见（布里瓦德、兰贝里斯、托托利塔）
  const cutRe = includeDe
    ? /[，,。、上下中在于从的以为沿]/g
    : /[，,。、上下中在于从]/g
  for (const suffix of suffixes) {
    if (!segment.endsWith(suffix) || segment.length === suffix.length)
      continue
    const suffixStart = segment.length - suffix.length
    let cut = -1
    let cutLen = 0
    for (const m of segment.matchAll(cutRe)) {
      if (m.index! + m[0].length <= suffixStart && m.index! > cut) {
        cut = m.index!
        cutLen = m[0].length
      }
    }
    if (cut >= 0)
      return segment.slice(cut + cutLen).replace(/^的+/, '')
  }
  return segment
}

/** 自然后缀保守检查：排除介词开头主体与「…的银河」式尾部。 */
function naturalSuffixAccept(segment: string): boolean {
  if (/^[在从于沿]/.test(segment))
    return false
  if (!segment.includes('的'))
    return true
  const tail = segment.slice(segment.lastIndexOf('的') + 1)
  // 「的」之后须以词表地名或强地理字开头
  if (leadingKnownPlace(tail) !== '')
    return true
  return /^[山川河湖海湾岛滩谷峰瀑溪礁岭林洋洲冰苔沙雪原]/.test(tail)
}

/** 段以某个国家前缀开头时，返回 [前缀, 剩余]（最长匹配）；否则返回 null。 */
function splitLeadingCountryPrefix(segment: string): [string, string] | null {
  for (const prefix of PREFIX_SORTED) {
    if (segment.startsWith(prefix) && segment.length > prefix.length)
      return [prefix, segment.slice(prefix.length)]
  }
  return null
}

/**
 * 判定一个「独立段」是否为地理段，并在需要时把复合段拆开。
 * @param segment 待判定的独立段
 * @param lenient 是否允许宽松拆分（多段尾部用）
 * @returns 该段可拆出的地理子段（按「具体 → 国家」顺序）；非地理段返回 null
 */
function classifySegment(segment: string, lenient: boolean): string[] | null {
  // 1. 精确命中国家 / 知名地区
  if (COUNTRIES.has(segment))
    return [segment]
  if (KNOWN_PLACES.has(segment))
    return [segment]

  const leading = splitLeadingCountryPrefix(segment)

  // 2. 保护地后缀最可靠，优先整体识别并裁剪主体前缀；
  //    必须早于行政区拆分，否则「史密斯洛克州立公园」会被切成
  //    [立公园, 史密斯洛克州]。段首国家前缀时保留国家拆分
  //    （西班牙内华达山脉国家公园）。
  if (endsWithSuffix(segment, PARK_SUFFIXES)) {
    const trimmed = trimBeforeSuffix(segment, PARK_SUFFIXES, false)
    if (leading && trimmed.startsWith(leading[0])) {
      const rest = trimmed.slice(leading[0].length)
      if (rest.length >= 2)
        return [rest, leading[0]]
    }
    return [trimmed]
  }

  // 3. 国家前缀拆分（修复「美国爱达荷州」被后缀整体吞掉、country 丢失）
  const byPrefix = splitByCountryPrefix(segment, lenient)
  if (byPrefix)
    return byPrefix

  // 4. 无国家前缀的尾段做「具体地点 + 行政区」拆分（缅因州米利诺基特）
  if (lenient) {
    const adminSplit = splitAdminPlace(segment, true)
    if (adminSplit.length > 1)
      return adminSplit
  }

  // 5. 行政区后缀：「…古城区」类主体排除
  if (endsWithSuffix(segment, ADMIN_SUFFIXES) && !segment.endsWith('城区'))
    return [segment]

  // 6. 自然后缀：保守检查并裁剪主体前缀
  if (endsWithSuffix(segment, NATURAL_SUFFIXES) && naturalSuffixAccept(segment))
    return [trimBeforeSuffix(segment, NATURAL_SUFFIXES, true)]

  // 7. 方向地区：加拿大西北部、非洲南部
  if (DIRECTION_RE.test(segment))
    return [segment]

  return null
}

// ---------------------------------------------------------------------------
// 单段内嵌地点提取
// ---------------------------------------------------------------------------

/**
 * 单段（无逗号分隔）内嵌地点提取。Bing 单段文本里主体与地点混排，如
 * 「柬埔寨吴哥窟的日出」「北极熊在加拿大沉睡」「柏林亚历山大广场的复活节装饰」。
 *
 * 依次尝试：段首国家前缀 → 段中被边界包围国家 → 词表地名（任意位置）→
 * 段首行政区后缀词 → 切点之后地理信号 → 英文「 in 」切点。保守策略。
 */
function extractEmbedded(segment: string): string[] | null {
  // 0. 段首国家前缀严格拆分
  const byPrefix = splitByCountryPrefix(segment, false)
  if (byPrefix)
    return byPrefix

  // 1. 段中 / 段尾被切点包围的国家：北极熊在加拿大沉睡
  const countryInside = findCountryInSegment(segment)
  if (countryInside && segment.indexOf(countryInside) > 0)
    return [countryInside]

  // 2. 全段任意位置命中词表地名（取最早；同位置取最长）
  const hits: Array<[number, string]> = []
  for (const place of KNOWN_PLACES) {
    const at = segment.indexOf(place)
    if (at >= 0)
      hits.push([at, place])
  }
  if (hits.length > 0) {
    hits.sort((a, b) => a[0] - b[0] || b[1].length - a[1].length)
    return [hits[0]![1]]
  }

  // 3. 段首即为行政区后缀词，其后在切点处结束地理部分：
  // 「缅因州达马里斯科塔地区的佩马基德灯塔」→ 缅因州 / 达马里斯科塔地区
  for (const suffix of ['州', '省', '市', '邦', '郡', '自治区', '地区', '大区']) {
    const idx = segment.indexOf(suffix)
    if (idx > 0) {
      const head = segment.slice(0, idx + suffix.length)
      const rest = segment.slice(idx + suffix.length)
      const cut = rest.search(/[的在]/)
      if (cut > 0) {
        const middle = rest.slice(0, cut)
        if (isLikelyGeoPhrase(middle))
          return [middle, head]
      }
      return [head]
    }
  }

  // 4. 切点之后寻找地理信号：…的XXX / …在XXX / …附近XXX
  for (const marker of ['的', '附近', '中', '上', '在', '于']) {
    const idx = segment.indexOf(marker)
    if (idx <= 0)
      continue
    const tail = segment.slice(idx + marker.length)
    if (!tail)
      continue
    if (COUNTRIES.has(tail) || KNOWN_PLACES.has(tail))
      return [tail]
    if (endsWithGeoSuffix(tail))
      return [tail]
    const lead = leadingKnownPlace(tail)
    if (lead)
      return [lead]
    const byPrefixTail = splitByCountryPrefix(tail, false)
    if (byPrefixTail)
      return byPrefixTail
    const inner = innerSuffixPrefix(tail)
    if (inner)
      return [inner]
  }

  // 5. 英文切点：Quiver trees in Namibia / Oktoberfest in Munich
  const inIdx = segment.indexOf(' in ')
  if (inIdx >= 0) {
    const tail = segment.slice(inIdx + 4)
    if (COUNTRIES.has(tail))
      return [tail]
    const lead = leadingKnownPlace(tail)
    if (lead)
      return [lead]
  }

  return null
}

/** 无词表时粗略判断短语是否像地名（含地理后缀或方向词）。 */
function isLikelyGeoPhrase(phrase: string): boolean {
  return endsWithGeoSuffix(phrase)
    || DIRECTION_RE.test(phrase)
    || /[山川河湖海湾岛滩谷峰]/.test(phrase)
}

// ---------------------------------------------------------------------------
// 文本规范化
// ---------------------------------------------------------------------------

/** 解码常见 HTML 实体（Bing 文本中 &nbsp; 为字面量，会破坏后缀判定）。 */
function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(Number.parseInt(h, 16)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, '\'')
    .replace(/&ldquo;/g, '“')
    .replace(/&rdquo;/g, '”')
    .replace(/&amp;/g, '&')
}

/** 清理单段：折叠空白、去尾句号。 */
function cleanSegment(s: string): string {
  return s.replace(/\s+/g, ' ').trim().replace(/[。.…]+$/, '').trim()
}

// ---------------------------------------------------------------------------
// 对外接口
// ---------------------------------------------------------------------------

/**
 * 解析 copyright 文本，返回识别出的地理信息。
 * @param copyright Bing 原始 copyright 字段
 */
export function parseCopyrightGeo(copyright?: string | null): GeoInfo {
  const empty: GeoInfo = { chain: [], country: '', admin: '', place: '' }
  if (!copyright || copyright === 'undefined')
    return empty

  // 规范化：HTML 实体 → 全角括号 → 去尾部版权块
  const normalized = decodeEntities(copyright).replace(/（/g, '(').replace(/）/g, ')')
  const main = normalized.replace(/\s*\([^()]*\)\s*$/, '').trim()
  const segments = main.split(/，|,\s*/).map(cleanSegment).filter(Boolean)
  if (segments.length === 0)
    return empty

  const geoParts: string[] = []

  if (segments.length === 1) {
    // 单段：先按严格独立地理段判定，再尝试内嵌提取
    const only = segments[0]!
    const direct = classifySegment(only, false) ?? extractEmbedded(only)
    if (direct)
      geoParts.push(...direct)
  }
  else {
    // 多段：从尾部贪心，遇首个非地理段即停止（该段及其前段视为主体）
    for (let i = segments.length - 1; i >= 0; i--) {
      const parts = classifySegment(segments[i]!, true)
      if (!parts)
        break
      geoParts.unshift(...parts)
    }
    // 尾部贪心一无所获时（国家 / 地点出现在中段），全段保守扫描兜底
    if (geoParts.length === 0) {
      for (const seg of segments) {
        const parts = classifySegment(seg, false) ?? extractEmbedded(seg)
        if (parts) {
          for (const p of parts) {
            if (geoParts[geoParts.length - 1] !== p)
              geoParts.push(p)
          }
        }
      }
    }
  }

  if (geoParts.length === 0)
    return empty

  const country = COUNTRIES.has(geoParts[geoParts.length - 1]!)
    ? geoParts[geoParts.length - 1]!
    : ''
  const body = country ? geoParts.slice(0, -1) : geoParts.slice()
  // 末端非国家部分作为行政区（…州 / …省 / 大区 / 方向地区），其余作为具体地点
  const admin = body.length > 0 && isAdminLike(body[body.length - 1]!)
    ? body.pop()!
    : ''
  const place = body.join(' · ')

  return {
    chain: geoParts,
    country,
    admin,
    place,
  }
}

/** 判断段是否属于行政区（…州 / …省 / …大区 / 方向地区 等）。 */
function isAdminLike(segment: string): boolean {
  return /(?:[省州郡邦县]|自治区|特别行政区|地区|大区|高地)$/.test(segment)
    || DIRECTION_RE.test(segment)
    || ['英格兰', '苏格兰', '威尔士', '北爱尔兰'].includes(segment)
}

/**
 * 生成 OpenStreetMap 地名搜索链接（方案 B：不嵌图，点击跳真实地图）。
 * @param query 地点查询词；缺省时由调用方回退到整条地理链
 */
export function buildMapUrl(query: string): string {
  return `https://www.openstreetmap.org/search?query=${encodeURIComponent(query)}`
}
