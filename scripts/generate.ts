import fs from 'fs-extra'
import fetch from 'node-fetch'
import { formatDate } from '~/utils'

async function start() {
    const response = await fetch('https://bing.ajycc20.top/api/bing')
    const data = await response.json()
    const date = formatDate(new Date(), 'YYYY-MM-DD');
    
    const text = `### ${date} —— ${data.copyright}\n${data.urlLink}`
    const readme = await fs.readFile('README.md', 'utf-8')
    const newReadme = readme.replace(/<!-- events start -->([\s\S]*?)<!-- events end -->/, /<!-- events start -->\n${text}\n<!-- events end -->/)
    await fs.writeFile('README.md', newReadme);
    console.log('update success');
}

start();