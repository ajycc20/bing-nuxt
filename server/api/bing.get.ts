import { BING_API, BING_DOMAIN, REGEX_FORMAT } from "~/constants";
import { ImageInfo, ImageInfoBase, ImageInfoFull } from "~/types";
import kv from '@vercel/kv'

export default defineEventHandler(async() => {
    const date = formatDate(new Date(), 'YYYY-MM-DD');
    const todayData = (await kv.get(date)) as ImageInfoFull;
    
    if (!todayData) {
        const dayInfo = await $fetch(BING_API) as ImageInfo;
        const imageInfo = dayInfo.images?.[0];
        const imageInfoWithLink = generateBingLink(imageInfo);

        await kv.set(date, imageInfoWithLink);
        return imageInfoWithLink;
    }

    return todayData
})

const generateBingLink = (imageInfo: ImageInfoBase): ImageInfoFull => {
    const bingImageUrl = imageInfo.url;
    return {
        ...imageInfo,
        urlLink: `${BING_DOMAIN}${bingImageUrl}`
    }
}

const formatDate = (date: Date, formatStr: string) => {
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