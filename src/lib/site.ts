/**
 * 网站级文案与入口顺序。path 相对站点根目录，交给 sitePath 处理部署前缀。
 * 顺序决定三页轮盘的正向。增加主题也要同步检查动效角度和视觉素材。
 */
export const site = {
  title: 'Three Worlds, One Universe',
  language: 'en',
  navigation: [
    { label: 'Home', path: '', world: 'nature' },
    { label: 'Research', path: 'research/', world: 'technology' },
    { label: 'Blog', path: 'blog/', world: 'magic' },
  ],
} as const;

/** 主题标识同时用于页面属性、样式选择器和画作文件名。 */
export type World = (typeof site.navigation)[number]['world'];
