import fs from 'fs-extra';
import fetch from 'node-fetch';
import { ImageInfoFull } from '~/types';
import { formatDate } from '~/utils';

async function start() {
  const baseREADME = await fs.readFile('README.md', 'utf-8');
  const todayDate = formatDate(new Date(), 'YYYY-MM-DD');
  const regMatchImageInfo = /<!-- events start -->([\s\S]*?)<!-- events end -->/;
  const baseImageText = baseREADME.match(regMatchImageInfo)![1] ?? '';

  if (baseImageText.indexOf(todayDate) !== -1) {
    return;
  }

  const response = await fetch('https://bing.ajycc20.top/api/bing');
  const todayImageData = (await response.json()) as ImageInfoFull;
  const rendererImage = `![${todayImageData.copyright}](${todayImageData.urlLink})`;
  const currentRenderText = `### ${todayDate} —— ${todayImageData.copyright}\n${rendererImage}\n${baseImageText}`;

  const newReadme = baseREADME.replace(
    /<!-- events start -->([\s\S]*?)<!-- events end -->/,
    `<!-- events start -->\n${currentRenderText}<!-- events end -->`
  );
  await fs.writeFile('README.md', newReadme);
  console.log('update success');
}

start();
