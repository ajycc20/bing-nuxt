export interface NavigationItem {
  to: string
  name: string
  icon: string
}

export const navigationItems: NavigationItem[] = [
  {
    to: '/',
    name: '首页',
    icon: 'i-material-symbols:home',
  },
  {
    to: '/random',
    name: '随机',
    icon: 'i-material-symbols:shuffle',
  },
  {
    to: '/gallery',
    name: '画廊',
    icon: 'i-material-symbols:grid-on',
  },
  {
    to: '/calendar',
    name: '月历',
    icon: 'i-material-symbols:calendar-month',
  },
  {
    to: '/about',
    name: '关于',
    icon: 'i-material-symbols:info',
  },
]
