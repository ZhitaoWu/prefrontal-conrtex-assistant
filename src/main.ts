import './styles.css';
import { mountApp } from './ui/app';
import { trackDailyUsage } from './ui/usage';

// 外观主题：跟随系统为默认，可手动覆盖（"我的"页选择；独立于训练数据的 localStorage 键）
const THEME_KEY = 'focusladder:theme';
export function applyTheme(theme: string): void {
  if (theme === 'light' || theme === 'dark') {
    document.documentElement.dataset.theme = theme;
  } else {
    delete document.documentElement.dataset.theme;
  }
}
applyTheme(localStorage.getItem(THEME_KEY) ?? '');

mountApp(document.getElementById('app')!);
trackDailyUsage();   // 每日使用时长自限（PRODUCT-SPEC §3.7）

// PWA：仅生产构建注册 Service Worker（dev 模式不注册，避免 HMR 缓存干扰）
if (import.meta.env.PROD && import.meta.env.MODE !== 'android' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js');
  });
}
