import fs from 'fs-extra'
import fetch from 'node-fetch'
import type { ImageInfoFull } from '~/types'
import { getTodayAndYesterdayDate } from '~/utils/date'

async function start(): Promise<void> {
  const baseREADME = await fs.readFile('README.md', 'utf-8')
  const { currentDate: todayDate } = getTodayAndYesterdayDate('YYYY-MM-DD', new Date())
  const regMatchImageInfo = /<!-- events start -->([\s\S]*?)<!-- events end -->/
  const baseImageText = baseREADME.match(regMatchImageInfo)![1] ?? ''

  if (baseImageText.includes(todayDate))
    return

  const response = await fetch('https://bing.ajycc20.top/api/bing')
  const todayImageData = (await response.json()) as ImageInfoFull
  const rendererImage = `![${todayImageData.copyright}](${todayImageData.urlLink})`

  const { currentDate, previousDate } = getTodayAndYesterdayDate('YYYY-MM')
  let currentRenderText
  if (currentDate !== previousDate) {
    await createBakFile(`docs/${previousDate}.md`, baseImageText)
    currentRenderText = `### ${todayDate} —— ${todayImageData.copyright}\n${rendererImage}\n`
  }
  else {
    currentRenderText = baseImageText ? [`### ${todayDate} —— ${todayImageData.copyright}\n${rendererImage}`, baseImageText].join('\n') : `### ${todayDate} —— ${todayImageData.copyright}\n${rendererImage}`
  }

  const newReadme = baseREADME.replace(
    /<!-- events start -->([\s\S]*?)<!-- events end -->/,
    `<!-- events start -->\n${currentRenderText}<!-- events end -->`,
  )
  await fs.writeFile('README.md', newReadme)
  console.log('update success')
}

async function createBakFile(path: string, rendererText: string): Promise<void> {
  await fs.outputFile(path, rendererText, (err) => {
    if (err)
      throw err
  })
}

start()
