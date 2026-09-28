import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// PWA 图标资源生成配置：
//   npx pwa-assets-generator
// 源文件 public/logo.svg，产物同样输出到 public/。
// 基于官方 minimal-2023 preset，仅覆盖 maskable 一项：
// maskable 图标会被系统按圆形/圆角等各种形状裁剪，规范要求整幅不透明、
// 内容收敛在中央 80% 安全区内。默认 resizeOptions.background 为白色，
// 源 SVG 圆外区域会露白；这里把背景填成品牌蓝，与蓝圆融合成全蓝底白 B。
export default defineConfig({
  preset: {
    ...minimal2023Preset,
    maskable: {
      ...minimal2023Preset.maskable,
      resizeOptions: {
        ...minimal2023Preset.maskable.resizeOptions,
        background: '#2563EB',
      },
    },
  },
  images: ['public/logo.svg'],
})
