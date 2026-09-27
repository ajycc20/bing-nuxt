import {
  defineConfig,
  presetIcons,
  presetWind4,
} from 'unocss'

/**
 * UnoCSS 配置（T3.3 精简）
 *
 * - presetWind4：v66 的核心原子化预设（旧配置误用 v65 残留的 presetWind3，
 *   导致 @unocss/core 65/66 双版本并存，统一到 v66 后冲突消除）；
 * - presetIcons：about.vue 与 GalleryBrowser.vue 使用了 i-material-symbols:* /
 *   i-grommet-icons:* 图标类，需保留。
 *
 * 已删除：presetAttributify / presetTypography / presetWebFonts（全站无对应用法）、
 * transformerDirectives / transformerVariantGroup（无 @apply 与分组语法）、
 * 自定义 designSystem 主题（自定义色板/字体/阴影类均未被引用）。
 */
export default defineConfig({
  presets: [
    presetWind4(),
    presetIcons({
      scale: 1.2,
      extraProperties: {
        'color': 'inherit',
        // 避免拥挤场景下图标被压缩
        'min-width': '1.2em',
      },
    }),
  ],
})
