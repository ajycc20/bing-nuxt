import type { ImageInfo, ImageInfoFull } from '~/types'
import fs from 'fs-extra'
import fetch from 'node-fetch'
import { BING_API, BING_DOMAIN } from '../constants'
import { getTodayAndYesterdayDate } from '../utils/date'

interface BaseImageReadmeData {
  todayDate: string
  baseImageText: string
  todayImageData: ImageInfoFull
  rendererImage: string
}

type WriteTodayImageToReadme = BaseImageReadmeData & { baseREADME: string }

/**
 * @description start generate docs/YYYY-MM.md
 */
async function start(): Promise<void> {
  try {
    const { baseREADME, todayDate, baseImageText, todayImageData, rendererImage } = await getRendererImageAndBaseInfo()
    if (baseImageText.includes(todayDate)) {
      console.log('Today\'s image already exists in README.md, skipping update')
      return
    }

    const currentRenderText = await getCurrentRenderText({ todayDate, todayImageData, baseImageText, rendererImage })

    // 安全的正则替换，确保匹配成功
    const regex = /<!-- events start -->([\s\S]*?)<!-- events end -->/
    if (regex.test(baseREADME)) {
      const newReadme = baseREADME.replace(
        regex,
        `<!-- events start -->\n${currentRenderText}<!-- events end -->`,
      )
      await writeFile('README.md', newReadme)
    }
    else {
      console.error('Could not find events section in README.md')
    }
  }
  catch (error) {
    console.error('Error in start function:', error)
  }
}

/**
 * @description get current render text
 * @param {BaseImageReadmeData} param0
 */
async function getCurrentRenderText({ todayDate, todayImageData, baseImageText, rendererImage }: BaseImageReadmeData): Promise<string> {
  const { currentDate, previousDate } = getTodayAndYesterdayDate('YYYY-MM')
  let currentRenderText
  console.log(currentDate, previousDate, todayDate, 'currentDate, previousDate, todayDate')
  if (currentDate !== previousDate) {
    await createArchivedFile(`docs/${previousDate}.md`, baseImageText)

    if (currentDate.substring(0, 4) !== previousDate.substring(0, 4))
      await moveFileToYearDir()

    currentRenderText = `### ${todayDate} —— ${todayImageData.copyright}\n${rendererImage}\n`
  }
  else {
    currentRenderText = baseImageText ? [`### ${todayDate} —— ${todayImageData.copyright}\n${rendererImage}`, baseImageText].join('\n') : `### ${todayDate} —— ${todayImageData.copyright}\n${rendererImage}`
  }
  return currentRenderText
}

/**
 * @description get renderer image and base info
 */
async function getRendererImageAndBaseInfo(): Promise<WriteTodayImageToReadme> {
  const baseREADME = await fs.readFile('README.md', 'utf-8')
  const { currentDate: todayDate } = getTodayAndYesterdayDate('YYYY-MM-DD', new Date())
  const regMatchImageInfo = /<!-- events start -->([\s\S]*?)<!-- events end -->/
  const matchResult = baseREADME.match(regMatchImageInfo)
  const baseImageText: string = matchResult && matchResult[1] ? matchResult[1] : ''

  let todayImageData: ImageInfoFull
  try {
    // 尝试从部署的API获取数据
    const response = await fetch('https://bing.ajycc20.top/api/bing')
    if (!response.ok) {
      throw new Error(`API response failed with status ${response.status}`)
    }
    todayImageData = (await response.json()) as ImageInfoFull
  }
  catch (error) {
    console.error('Failed to fetch from deployed API, trying direct Bing API:', error)
    // 备选方案：直接从Bing官方API获取数据
    try {
      const dayInfo = (await fetch(BING_API)).json() as Promise<ImageInfo>
      const imageInfo = (await dayInfo).images?.[0]
      if (!imageInfo) {
        throw new Error('No image data from Bing API')
      }
      todayImageData = generateBingFull(imageInfo, todayDate)
    }
    catch (bingError) {
      console.error('Failed to fetch from Bing API:', bingError)
      // 如果所有API都失败，使用默认数据
      todayImageData = {
        url: '',
        urlbase: '',
        copyright: '无法获取今日壁纸',
        copyrightlink: '',
        title: '',
        quiz: '',
        wp: false,
        hsh: '',
        drk: 0,
        top: 0,
        bot: 0,
        startdate: '',
        fullstartdate: '',
        enddate: '',
        hs: [],
        urlLink: '',
        UHDUrlLink: '',
        imageKey: todayDate
      }
    }
  }

  const rendererImage = todayImageData.urlLink ? `![${todayImageData.copyright}](${todayImageData.urlLink})` : ''

  return {
    baseREADME,
    todayDate,
    baseImageText,
    todayImageData,
    rendererImage,
  }
}

function generateBingFull(imageInfo: any, currentDate: string): ImageInfoFull {
  const bingImageUrl = imageInfo.url
  return {
    ...imageInfo,
    urlLink: `${BING_DOMAIN}${bingImageUrl}`,
    UHDUrlLink: getUHDUrlLink(bingImageUrl),
    imageKey: currentDate,
  }
}

function getUHDUrlLink(baseImageUrl: string = ''): string {
  const flag = '1920x1080.jpg'
  const flagIndex = baseImageUrl.indexOf(flag)
  let resUrl = ''

  if (flagIndex !== -1)
    resUrl = `${BING_DOMAIN}${baseImageUrl.substring(0, flagIndex)}UHD.jpg&qlt=100`
  return resUrl
}

/**
 * @description move file to the year dir
 * without current year file
 * eg. docs/2021-01.md -> docs/2021/2021-01.md
 */
async function moveFileToYearDir(): Promise<void> {
  try {
    // 确保docs目录存在
    if (!(await fs.pathExists('docs'))) {
      await fs.mkdir('docs', { recursive: true })
    }

    const files = await fs.readdir('docs').then(files => files.filter(file => file.endsWith('.md')))
    const yearDir = [...new Set(files.map(file => file.substring(0, 4)))].filter(dir => dir !== new Date().getFullYear().toString())

    for (const dir of yearDir) {
      const dirPath = `docs/${dir}`
      try {
        if (!(await fs.pathExists(dirPath))) {
          await fs.mkdir(dirPath, { recursive: true })
          console.log(`Created directory: ${dirPath}`)
        }

        for (const file of files) {
          if (file.startsWith(dir)) {
            const currentPath = `docs/${file}`
            const targetPath = `${dirPath}/${file}`

            // 确保源文件存在且目标文件不存在
            if (await fs.pathExists(currentPath) && !(await fs.pathExists(targetPath))) {
              await moveFile(currentPath, targetPath)
            }
          }
        }
      }
      catch (error) {
        console.error(`Error processing directory ${dirPath}:`, error)
      }
    }
  }
  catch (error) {
    console.error('Error in moveFileToYearDir function:', error)
  }
}

/**
 * @description create archived file
 * @param {string} path file path
 * @param {string} rendererText file content
 */
async function createArchivedFile(path: string, rendererText: string): Promise<void> {
  try {
    // 确保路径的目录存在
    const dirPath = path.substring(0, path.lastIndexOf('/'))
    if (dirPath && !(await fs.pathExists(dirPath))) {
      await fs.mkdir(dirPath, { recursive: true })
    }

    await fs.outputFile(path, rendererText)
    console.log(`Create ${path} Success!`)
  }
  catch (error) {
    console.error(`Create ${path} Archived Error:`, error)
  }
}

/**
 * @description move file
 * @param {string} currentSrc
 * @param {string} targetSrc
 */
async function moveFile(currentSrc: string, targetSrc: string): Promise<void> {
  try {
    await fs.move(currentSrc, targetSrc)
    console.log(`Move ${currentSrc} Success!`)
  }
  catch (err) {
    console.error(err, `Move ${currentSrc} Error!`)
  }
}

/**
 * @description write file
 * @param {string} path file path
 * @param {string} rendererText file content
 */
async function writeFile(path: string, rendererText: string): Promise<void> {
  try {
    await fs.writeFile(path, rendererText)
    console.log(`Write ${path} Success`)
  }
  catch (error) {
    console.error(error, `Write ${path} Error!`)
  }
}

start()
