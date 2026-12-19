import type { AppLanguage } from '@/types/nutrition';

const zh = {
  today: '今天',
  search: '记餐',
  recipes: '菜谱',
  log: '日志',
  profile: '我的',
  language: '界面语言',
  chinese: '中文',
  english: 'English',
  sayIt: '说一句',
  photo: '拍一拍',
  scan: '扫一扫',
  find: '搜一搜',
  drinks: '奶茶调节',
  plan: '本周菜单',
  prep: '备餐分盒',
  compare: '比一比',
  overlay: '改正这条',
  restoreOfficial: '切回官方原值',
  shareWeek: '分享本周小结',
};

const en: typeof zh = {
  today: 'Today',
  search: 'Log',
  recipes: 'Recipes',
  log: 'Diary',
  profile: 'Me',
  language: 'Language',
  chinese: '中文',
  english: 'English',
  sayIt: 'Say it',
  photo: 'Photo',
  scan: 'Scan',
  find: 'Search',
  drinks: 'Drink builder',
  plan: 'Week plan',
  prep: 'Meal prep',
  compare: 'Compare',
  overlay: 'Correct this food',
  restoreOfficial: 'Restore official values',
  shareWeek: 'Share weekly recap',
};

export function t(language: AppLanguage, key: keyof typeof zh): string {
  return (language === 'en' ? en : zh)[key];
}
