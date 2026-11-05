import './styles.css';
import { mountApp } from './ui/app';

mountApp(document.getElementById('app')!);

// PWA：仅生产构建注册 Service Worker（dev 模式不注册，避免 HMR 缓存干扰）
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js');
  });
}
