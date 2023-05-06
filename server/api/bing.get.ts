import { BING_API, BING_DOMAIN } from '~/constants';
import { ImageInfo, ImageInfoBase, ImageInfoFull } from '~/types';
import { formatDate } from '~/utils';

import kv from '@vercel/kv';

export default defineEventHandler(async () => {
  const date = new Date();
  const currentDate = formatDate(date, 'YYYY-MM-DD');
  const prevousDate = formatDate(new Date(date.getTime() - 24 * 3600 * 1000), 'YYYY-MM-DD');
  const todayData = (await kv.get(currentDate)) as ImageInfoFull;
  const yesterDayData = (await kv.get(prevousDate)) as ImageInfoFull;

  if (!todayData) {
    const dayInfo = (await $fetch(BING_API)) as ImageInfo;
    const imageInfo = dayInfo.images?.[0];
    const imageInfoWithLink = generateBingLink(imageInfo);

    // 数据一致则不写入，直到获取到新的数据
    if (imageInfoWithLink.urlLink !== yesterDayData.urlLink) {
      await kv.set(currentDate, imageInfoWithLink);
    }
    return imageInfoWithLink;
  }

  return todayData;
});

const generateBingLink = (imageInfo: ImageInfoBase): ImageInfoFull => {
  const bingImageUrl = imageInfo.url;
  return {
    ...imageInfo,
    urlLink: `${BING_DOMAIN}${bingImageUrl}`,
  };
};
