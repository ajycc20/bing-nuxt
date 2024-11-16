export interface NavigationItem {
  to: string
  name: string
  icon: string
}

export const navigationItems: NavigationItem[] = [
  {
    to: '/',
    name: 'Home',
    icon: 'material-symbols:home',
  },
  {
    to: '/random',
    name: 'Random',
    icon: 'material-symbols:shuffle',
  },
  {
    to: '/gallery',
    name: 'Gallery',
    icon: 'material-symbols:grid-on',
  },
  {
    to: '/about',
    name: 'About',
    icon: 'material-symbols:info',
  },
]
