import fs from 'fs-extra'
import fetch from 'node-fetch'
import { getTodayAndYesterdayDate } from '../utils/date'
import type { ImageInfoFull } from '~/types'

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
  const { baseREADME, todayDate, baseImageText, todayImageData, rendererImage } = await getRendererImageAndBaseInfo()
  if (baseImageText.includes(todayDate))
    return

  const currentRenderText = await getCurrentRenderText({ todayDate, todayImageData, baseImageText, rendererImage })

  const newReadme = baseREADME.replace(
    /<!-- events start -->([\s\S]*?)<!-- events end -->/,
    `<!-- events start -->\n${currentRenderText}<!-- events end -->`,
  )
  await writeFile('README.md', newReadme)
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
  const baseImageText = baseREADME.match(regMatchImageInfo)![1] ?? ''

  const response = await fetch('https://bing.ajycc20.top/api/bing')
  const todayImageData = (await response.json()) as ImageInfoFull
  const rendererImage = `![${todayImageData.copyright}](${todayImageData.urlLink})`

  return {
    baseREADME,
    todayDate,
    baseImageText,
    todayImageData,
    rendererImage,
  }
}

/**
 * @description move file to the year dir
 * without current year file
 * eg. docs/2021-01.md -> docs/2021/2021-01.md
 */
async function moveFileToYearDir(): Promise<void> {
  const files = await fs.readdir('docs').then(files => files.filter(file => file.endsWith('.md')))
  const yearDir = [...new Set(files.map(file => file.substring(0, 4)))].filter(dir => dir !== new Date().getFullYear().toString())

  for (const dir of yearDir) {
    try {
      await fs.readdir(`docs/${dir}`)
    }
    catch (error) {
      await fs.mkdir(`docs/${dir}`)
    }

    for (const file of files) {
      if (file.startsWith(dir))
        await moveFile(`docs/${file}`, `docs/${dir}/${file}`)
    }
  }
}

/**
 * @description create archived file
 * @param {string} path file path
 * @param {string} rendererText file content
 */
async function createArchivedFile(path: string, rendererText: string): Promise<void> {
  try {
    await fs.outputFile(path, rendererText)
    console.log(`Create ${path} Success!`)
  }
  catch (error) {
    console.error(error, `Create ${path} Archived Error!`)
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
