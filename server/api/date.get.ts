import kv from '@vercel/kv'
import { formatDate } from '~/utils'

export default defineEventHandler(async (event) => {
    const query = getQuery(event);
    const dayTime = formatDate(new Date(query.day));

    const imageData = (await kv.get(dayTime)) as ImageInfoFull;

    return imageData
})