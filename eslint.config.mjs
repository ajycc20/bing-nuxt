import antfu from '@antfu/eslint-config'

export default antfu({
  ignores: ['*.css', '**/*.css/**', '*.png', '**/*.png/**', '*.ico', '**/*.ico/**', '*.toml', '**/*.toml/**', '*.patch', '**/*.patch/**', '*.txt', '**/*.txt/**', '*.md', '**/*.md/**'],
  unocss: true,
  // 确保不使用 structuredClone
  rules: {
    'accessor-pairs': 'off',
  },
})
