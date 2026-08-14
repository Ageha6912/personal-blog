/* ============================================================
   平滑滚动（Lenis）+ 自动修复锚点定位 —— 全站 mount：
   列表页 ScrollStack 或首页使用 Lenis 时启用；
   reducedMotion 时退化为原生滚动。
   Lenis 由路由在每次切换前后统一销毁/重建，这里只负责创建与清理。
   ============================================================ */
'use strict';

window.App && App.register('*', function () {
    if (reducedMotion) return;

    /* 仅对包含长列表/滚动效果的页面启用 */
    const needsSmooth = !!document.querySelector('.scroll-stack-card') ||
        !!document.querySelector('.line-sidebar') ||
        document.body.classList.contains('is-home');
    if (!needsSmooth) return;

    let lenis = null;
    let rafId = 0;
    let destroyed = false;

    function onClick(e) {
        if (!lenis) return;
        const anchor = e.target.closest('a[href^="#"]');
        if (!anchor) return;
        const id = anchor.getAttribute('href').slice(1);
        if (!id) return;
        const target = document.getElementById(id);
        if (!target) return;
        e.preventDefault();
        lenis.scrollTo(target, { offset: -96, duration: 1.2 });
    }

    function init() {
        if (lenis || !window.Lenis || destroyed) return;
        lenis = new Lenis({
            /* 用 lerp 指数平滑替代 duration+渐近缓动：
               方向反转即时响应，避免"滑到底后向上滚要等缓动尾巴"的粘滞感 */
            lerp: 0.1,
            smoothWheel: true,
            touchMultiplier: 1.5
        });
        window.__lenis = lenis;

        function raf(time) {
            lenis.raf(time);
            rafId = requestAnimationFrame(raf);
        }
        rafId = requestAnimationFrame(raf);

        /* 锚点跳转交给 Lenis 平滑滚动到目标 */
        document.addEventListener('click', onClick);

        const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
        if (prefersReduced.addEventListener) {
            prefersReduced.addEventListener('change', (e) => {
                if (e.matches) { if (lenis) { lenis.destroy(); lenis = null; window.__lenis = null; } }
                else init();
            });
        }
    }

    /* CDN 异步加载可能晚于本脚本：立即尝试一次，再在 load 事件兜底 */
    init();
    const loadInit = () => init();
    window.addEventListener('load', loadInit);

    return () => {
        destroyed = true;
        removeEventListener('load', loadInit);
        document.removeEventListener('click', onClick);
        if (lenis) { lenis.destroy(); lenis = null; }
        if (rafId) cancelAnimationFrame(rafId);
        if (window.__lenis) window.__lenis = null;
    };
});
