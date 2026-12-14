/* ============================================================
   通用基础：工具函数 / 深浅色主题 / 滚动进度条 / 回到顶部
   / reveal 滚动出现 / 图片懒加载 / 平滑锚点兜底
   ============================================================ */
'use strict';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ============================================================
  深浅色主题
  - 以 <html> 上的 .dark 类切换（无独立的 light 类）
  - 记忆在 localStorage['vueuse-color-scheme']（值为 dark / light）
  - 未记忆时首次加载跟随系统 prefers-color-scheme
  - 点击按钮直接切换主题，无切换动画
  初始主题由 <head> 内联脚本已设好（避免首屏闪烁），这里同步图标与 meta。
  ============================================================ */
const themeToggle = $('#themeToggle');

function syncThemeUI(theme) {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    if (themeToggle) themeToggle.textContent = theme === 'dark' ? '☀️' : '🌙';
    /* 浅色、深色两个 theme-color 都改成当前主题色，手动切换后地址栏颜色也跟着变 */
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
        m.setAttribute('content', theme === 'dark' ? '#191919' : '#ffffff');
    });
}

/* 初始同步：读取记忆值（或跟随系统），只更新 UI，不写入记忆，
   这样未手动切换时仍会持续跟随系统深浅。 */
(function () {
    let stored = null;
    try { stored = localStorage.getItem('vueuse-color-scheme'); } catch (e) { /* 忽略 */ }
    const dark = stored === 'dark' ||
        (stored === null && window.matchMedia('(prefers-color-scheme: dark)').matches);
    syncThemeUI(dark ? 'dark' : 'light');
})();

function setThemeDark(dark) {
    document.documentElement.classList.toggle('dark', dark);
    try { localStorage.setItem('vueuse-color-scheme', dark ? 'dark' : 'light'); } catch (e) { /* 忽略 */ }
    syncThemeUI(dark ? 'dark' : 'light');
}

function toggleTheme() {
    setThemeDark(!document.documentElement.classList.contains('dark'));
}

if (themeToggle) {
    themeToggle.addEventListener('click', toggleTheme);
}

/* ============================================================
  滚动联动：进度条 + 回到顶部 + reveal 滚动出现
  ============================================================ */
const progressBar = $('#scrollProgress');
const backTop = $('#backTop');

function onScroll() {
    const doc = document.documentElement;
    const max = doc.scrollHeight - innerHeight;
    if (progressBar) progressBar.style.width = (max > 0 ? scrollY / max : 0) * 100 + '%';
    if (backTop) backTop.classList.toggle('show', scrollY > 400);
}
addEventListener('scroll', onScroll, { passive: true });
onScroll();

if (backTop) {
    backTop.addEventListener('click', () => {
        scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
    });
}

function initReveal() {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(en => {
            if (en.isIntersecting) {
                en.target.classList.add('visible');
                en.target.addEventListener('transitionend', () => {
                    en.target.style.transitionDelay = '';
                }, { once: true });
                observer.unobserve(en.target);
            }
        });
    }, { threshold: 0.12 });
    $$('.reveal').forEach(el => observer.observe(el));
    return () => observer.disconnect();
}
window.App && App.register('*', initReveal);

/* 图片懒加载：对 data-src 占位的 <img> 用 IntersectionObserver 滚动到才加载。
   原生 loading="lazy" 已覆盖多数场景；此观察器负责路由换页后注入的图片，
   确保滚动到视口附近才真正请求资源。 */
function initLazyImages() {
    const imgs = Array.from(document.querySelectorAll('img[data-src]'));
    if (!imgs.length) return;
    let observer;
    if ('IntersectionObserver' in window) {
        observer = new IntersectionObserver((entries) => {
            entries.forEach(en => {
                if (!en.isIntersecting) return;
                const img = en.target;
                img.src = img.getAttribute('data-src');
                img.removeAttribute('data-src');
                observer.unobserve(img);
            });
        }, { rootMargin: '200px' });
        imgs.forEach(img => observer.observe(img));
    } else {
        imgs.forEach(img => { img.src = img.getAttribute('data-src'); });
    }
    return () => { if (observer) observer.disconnect(); };
}
window.App && App.register('*', initLazyImages);

/* ============================================================
  其余平滑滚动兜底（对没有 scroll-behavior 的旧浏览器）
  ============================================================ */
$$('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        const target = document.querySelector(this.getAttribute('href'));
        if (target && !('scrollBehavior' in document.documentElement.style)) {
            e.preventDefault();
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    });
});
