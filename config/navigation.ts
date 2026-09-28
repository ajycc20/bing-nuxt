export interface NavigationItem {
  to: string
  /** 文案对应的 i18n key（nav.*） */
  nameKey: string
  icon: string
}

export const navigationItems: NavigationItem[] = [
  {
    to: '/',
    nameKey: 'nav.home',
    icon: 'i-material-symbols:home',
  },
  {
    to: '/random',
    nameKey: 'nav.random',
    icon: 'i-material-symbols:shuffle',
  },
  {
    to: '/gallery',
    nameKey: 'nav.gallery',
    icon: 'i-material-symbols:grid-on',
  },
  {
    to: '/calendar',
    nameKey: 'nav.calendar',
    icon: 'i-material-symbols:calendar-month',
  },
  {
    to: '/about',
    nameKey: 'nav.about',
    icon: 'i-material-symbols:info',
  },
]
