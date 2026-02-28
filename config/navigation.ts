export interface NavigationItem {
  to: string
  name: string
  icon: string
}

export const navigationItems: NavigationItem[] = [
  {
    to: '/',
    name: 'Home',
    icon: 'i-material-symbols:home',
  },
  {
    to: '/random',
    name: 'Random',
    icon: 'i-material-symbols:shuffle',
  },
  {
    to: '/gallery',
    name: 'Gallery',
    icon: 'i-material-symbols:grid-on',
  },
  {
    to: '/about',
    name: 'About',
    icon: 'i-material-symbols:info',
  },
]
