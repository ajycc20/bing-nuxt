import { BING_API, BING_DOMAIN } from "~/constants";
import { ImageInfo, ImageInfoBase, ImageInfoFull } from "~/types";
import { formatDate } from '~/utils'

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

