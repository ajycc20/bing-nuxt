import { REGEX_FORMAT } from "~/constants"

export const formatDate = (date: Date, formatStr: string = 'YYYY-MM-DD') => {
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